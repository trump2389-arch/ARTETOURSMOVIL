import { raw, Router } from 'express';
import { z } from 'zod';
import { asyncRoute, authControllers, forgotSchema, loginSchema, registerSchema, reportControllers, resourceController } from '../controllers/controllers.js';
import { authMiddleware, body, hasRole, requireRoles, type AuthRequest } from '../middlewares/http.js';
import type { LocationResult } from '../../data/services/openStreetMapGeocoder.js';
import type { OpenStreetMapRouter, RouteMode } from '../../data/services/openStreetMapRouter.js';
import type { AuthService, BookingRepository, ClientRepository, GuideRepository, PaymentRepository, ReportRepository, RoleRepository, SaleRepository, TourCategoryRepository, TourDepartureRepository, TourRepository, UserRepository } from '../../domain/repositories/repositories.js';

export const buildRoutes = (deps: {
	auth: AuthService;
	users: UserRepository;
	guides: GuideRepository;
	roles: RoleRepository;
	tours: TourRepository;
	tourCategories: TourCategoryRepository;
	tourDepartures: TourDepartureRepository;
	sales: SaleRepository;
	payments: PaymentRepository;
	paymentReceipts: {
		save: (paymentId: number, mimeType: string, content: Buffer) => Promise<{ comprobante_url: string }>;
		get: (paymentId: number) => Promise<{ mime_type: string; contenido: Buffer } | null>;
	};
	paymentMethods: { list: () => Promise<Array<{ id_metodo_pago: number; nombre: string }>> };
	clients: ClientRepository;
	bookings: BookingRepository;
	reports: ReportRepository;
	languages: { list: () => Promise<Array<{ id_idioma: number; nombre: string }>> };
	settings: { get: (userId: number, includeSystem?: boolean) => Promise<unknown>; save: (userId: number, section: string, input: Record<string, unknown>) => Promise<unknown> };
	permissions: { list: () => Promise<Array<{ id_permiso: number; nombre: string; descripcion: string }>> };
	locations: { search: (query: string) => Promise<LocationResult[]>; reverse: (latitude: number, longitude: number) => Promise<LocationResult | null> };
	routing: Pick<OpenStreetMapRouter, 'estimate'>;
}) => {
	const router = Router();
	const auth = authControllers(deps.auth);
	const routeEstimateSchema = z.object({
		points: z.array(z.object({ latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180) })).min(2).max(25),
		mode: z.enum(['WALKING', 'MOTORCYCLE', 'CAR', 'PUBLIC_TRANSIT']),
	});

	router.post('/auth/login', body(loginSchema), asyncRoute(auth.login));
	router.post('/auth/quick-role', asyncRoute(async (req, res) => {
		const role = String(req.body?.role ?? 'ADMINISTRADOR');
		if (!deps.auth.quickLoginByRole) return res.status(501).json({ error: 'Inicio rápido por rol no disponible' });
		return res.json(await deps.auth.quickLoginByRole(role));
	}));
	router.post('/auth/register', body(registerSchema), asyncRoute(auth.register));
	router.post('/auth/forgot-password', body(forgotSchema), asyncRoute(auth.forgotPassword));
	router.get('/auth/me', asyncRoute(auth.me));
	router.get('/languages', asyncRoute(async (_req, res) => res.json(await deps.languages.list())));

	router.use(authMiddleware(deps.auth));
	router.get('/locations/search', requireRoles('ADMINISTRADOR', 'GUIA'), asyncRoute(async (req, res) => {
		const query = String(req.query.q ?? '').trim();
		if (query.length < 3) return res.json([]);
		if (query.length > 160) return res.status(400).json({ error: 'La búsqueda no puede superar 160 caracteres.' });
		return res.json(await deps.locations.search(query));
	}));
	router.get('/locations/reverse', requireRoles('ADMINISTRADOR', 'GUIA'), asyncRoute(async (req, res) => {
		const latitude = Number(req.query.lat);
		const longitude = Number(req.query.lon);
		if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
			return res.status(400).json({ error: 'Coordenadas inválidas.' });
		}
		return res.json(await deps.locations.reverse(latitude, longitude));
	}));
	router.post('/routes/estimate', requireRoles('ADMINISTRADOR', 'GUIA'), body(routeEstimateSchema), asyncRoute(async (req, res) => {
		return res.json(await deps.routing.estimate(req.body.points, req.body.mode as RouteMode));
	}));
	router.get('/tour-route-schema', requireRoles('ADMINISTRADOR', 'GUIA'), asyncRoute(async (_req, res) => {
		return res.json({ available: await deps.tours.routeSchemaAvailable() });
	}));

	const users = resourceController(deps.users);
	const guides = resourceController(deps.guides);
	const roles = resourceController(deps.roles);
	const tours = resourceController(deps.tours);
	const tourCategories = resourceController(deps.tourCategories);
	const tourDepartures = resourceController(deps.tourDepartures);
	const sales = resourceController(deps.sales);
	const payments = resourceController(deps.payments);
	const receiptImage = raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '5mb' });
	router.post('/payments/:id/comprobante', requireRoles('ADMINISTRADOR'), receiptImage, asyncRoute(async (req, res) => {
		const paymentId = Number(req.params.id);
		if (!Number.isSafeInteger(paymentId) || paymentId <= 0) return res.status(400).json({ error: 'Id de abono inválido.' });
		const mimeType = req.get('content-type')?.split(';')[0].trim().toLowerCase();
		const content = req.body;
		if (!Buffer.isBuffer(content) || !mimeType) return res.status(400).json({ error: 'Selecciona una imagen válida.' });

		const validImage = mimeType === 'image/jpeg'
			? content.length >= 3 && content[0] === 0xff && content[1] === 0xd8 && content[2] === 0xff
			: mimeType === 'image/png'
				? content.length >= 8 && content.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
				: mimeType === 'image/webp'
					? content.length >= 12 && content.toString('ascii', 0, 4) === 'RIFF' && content.toString('ascii', 8, 12) === 'WEBP'
					: false;
		if (!validImage) return res.status(415).json({ error: 'El comprobante debe ser una imagen JPG, PNG o WEBP válida.' });

		return res.json(await deps.paymentReceipts.save(paymentId, mimeType, content));
	}));
	router.get('/payments/:id/comprobante', requireRoles('ADMINISTRADOR'), asyncRoute(async (req, res) => {
		const paymentId = Number(req.params.id);
		if (!Number.isSafeInteger(paymentId) || paymentId <= 0) return res.status(400).json({ error: 'Id de abono inválido.' });
		const receipt = await deps.paymentReceipts.get(paymentId);
		if (!receipt) return res.status(404).json({ error: 'Este abono no tiene un comprobante guardado.' });
		res.setHeader('X-Content-Type-Options', 'nosniff');
		res.setHeader('Cache-Control', 'private, no-store');
		return res.type(receipt.mime_type).send(receipt.contenido);
	}));
	router.get('/payment-methods', requireRoles('ADMINISTRADOR'), asyncRoute(async (_req, res) => res.json(await deps.paymentMethods.list())));
	router.get('/tours/:id/pricing-stats', requireRoles('ADMINISTRADOR'), asyncRoute(async (req, res) => {
		const tourId = Number(req.params.id);
		if (!Number.isInteger(tourId) || tourId <= 0) return res.status(400).json({ error: 'Id de tour inválido.' });
		if (!deps.tours.getPricingStats) return res.status(501).json({ error: 'El resumen de reservas confirmadas no está disponible.' });
		return res.json(await deps.tours.getPricingStats(tourId));
	}));
	router.get('/permissions', asyncRoute(async (_req, res) => res.json(await deps.permissions.list())));
	router.get('/settings', asyncRoute(async (req, res) => {
		const currentUser = (req as AuthRequest).currentUser;
		if (!currentUser) return res.status(401).json({ error: 'Token requerido' });
		return res.json(await deps.settings.get(currentUser.id_usuario, hasRole(currentUser.roles, 'ADMINISTRADOR')));
	}));
	router.put('/settings/:section', asyncRoute(async (req, res) => {
		const currentUser = (req as AuthRequest).currentUser;
		if (!currentUser) return res.status(401).json({ error: 'Token requerido' });
		const section = String(req.params.section);
		if (['billing', 'integrations'].includes(section) && !hasRole(currentUser.roles, 'ADMINISTRADOR')) return res.status(403).json({ error: 'Rol insuficiente' });
		return res.json(await deps.settings.save(currentUser.id_usuario, section, req.body));
	}));
	const clients = resourceController(deps.clients);
	const bookings = resourceController(deps.bookings);
	const crud = (path: string, controller: ReturnType<typeof resourceController>, roles: string[]) => {
		router.get(path, requireRoles(...roles), asyncRoute(controller.list));
		router.get(`${path}/:id`, requireRoles(...roles), asyncRoute(controller.get));
		router.post(path, requireRoles(...roles), asyncRoute(controller.create));
		router.put(`${path}/:id`, requireRoles(...roles), asyncRoute(controller.update));
		router.delete(`${path}/:id`, requireRoles('ADMINISTRADOR'), asyncRoute(controller.remove));
	};

	crud('/users', users, ['ADMINISTRADOR']);
	crud('/guides', guides, ['ADMINISTRADOR', 'GUIA', 'TURISTA']);
	crud('/roles', roles, ['ADMINISTRADOR']);
	crud('/tours', tours, ['ADMINISTRADOR', 'GUIA', 'TURISTA']);
	crud('/tour-categories', tourCategories, ['ADMINISTRADOR', 'GUIA', 'TURISTA']);
	crud('/departures', tourDepartures, ['ADMINISTRADOR', 'GUIA', 'TURISTA']);
	crud('/sales', sales, ['ADMINISTRADOR']);
	crud('/payments', payments, ['ADMINISTRADOR']);
	crud('/clients', clients, ['ADMINISTRADOR', 'GUIA', 'TURISTA']);
	crud('/bookings', bookings, ['ADMINISTRADOR', 'GUIA', 'TURISTA']);

	const reports = reportControllers(deps.reports);
	router.get('/reports/kpis', asyncRoute(reports.kpis));
	router.get('/reports/sales', asyncRoute(reports.sales));
	router.get('/reports/top-tours', asyncRoute(reports.topTours));

	return router;
};