import { raw, Router } from 'express';
import { z } from 'zod';
import { asyncRoute, authControllers, forgotSchema, loginSchema, registerSchema, reportControllers, resetPasswordSchema, resourceController } from '../controllers/controllers.js';
import { authMiddleware, body, hasRole, requirePermission, requireRoles, sendPaginatedOrAll, type AuthRequest } from '../middlewares/http.js';
import type { LocationResult } from '../../data/services/openStreetMapGeocoder.js';
import type { OpenStreetMapRouter, RouteMode } from '../../data/services/openStreetMapRouter.js';
import type { AuthService, BookingRepository, ClientRepository, GuideRepository, PaymentRepository, ReportRepository, RoleRepository, SaleRepository, TourCategoryRepository, TourDepartureRepository, TourRepository, UserRepository } from '../../domain/repositories/repositories.js';
import { query } from '../../data/datasources/postgres.js';
import { hashPassword } from '../../data/services/passwords.js';
import { invalidateAuthProfileCache } from '../../data/services/postgresAuth.js';
import { ensureRbacSchema, recordAuditLog, ROLE_PERMISSIONS_MAP } from '../../data/services/rbac.js';
import { getTourPrimaryImageAsset } from '../../data/repositories/postgresRepositories.js';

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
	router.post('/auth/register', body(registerSchema), asyncRoute(auth.register));
	router.post('/auth/forgot-password', body(forgotSchema), asyncRoute(auth.forgotPassword));
	router.get('/auth/reset-password/validate', asyncRoute(auth.validateResetToken));
	router.post('/auth/reset-password', body(resetPasswordSchema), asyncRoute(auth.confirmResetPassword));
	router.get('/auth/me', asyncRoute(auth.me));
	router.get('/auth/setup-status', asyncRoute(async (_req, res) => {
		await ensureRbacSchema();
		const adminCount = await query<{ total: string }>(`
			select count(*)::text as total
			from artetours.usuarios u
			join artetours.usuario_roles ur on ur.id_usuario = u.id_usuario
			join artetours.roles r on r.id_rol = ur.id_rol
			where upper(trim(r.nombre)) = 'ADMINISTRADOR' and u.estado = 'ACTIVO'
		`);
		return res.json({ hasInitialAdmin: Number(adminCount.rows[0]?.total ?? 0) > 0 });
	}));
	router.post('/auth/setup-admin', asyncRoute(async (req, res) => {
		await ensureRbacSchema();
		const adminCount = await query<{ total: string }>(`
			select count(*)::text as total
			from artetours.usuarios u
			join artetours.usuario_roles ur on ur.id_usuario = u.id_usuario
			join artetours.roles r on r.id_rol = ur.id_rol
			where upper(trim(r.nombre)) = 'ADMINISTRADOR' and u.estado = 'ACTIVO'
		`);
		if (Number(adminCount.rows[0]?.total ?? 0) > 0) {
			return res.status(403).json({ error: 'El administrador inicial ya fue configurado. Solo un administrador autenticado puede crear nuevos administradores.' });
		}
		const email = String(req.body?.email ?? '').trim().toLowerCase();
		const password = String(req.body?.password ?? '');
		const nombre = String(req.body?.nombre ?? 'Administrador').trim();
		const apellido = String(req.body?.apellido ?? 'Principal').trim();
		if (!email || password.length < 8) {
			return res.status(400).json({ error: 'Ingresa un correo válido y una contraseña de al menos 8 caracteres.' });
		}
		const passHash = await hashPassword(password);
		const created = await query<{ id_usuario: number }>(
			`insert into artetours.usuarios (nombre, apellido, correo, estado, password_hash)
			 values ($1, $2, $3, 'ACTIVO', $4)
			 returning id_usuario`,
			[nombre, apellido, email, passHash],
		);
		const roleRow = await query<{ id_rol: number }>(`select id_rol from artetours.roles where upper(trim(nombre)) = 'ADMINISTRADOR' limit 1`);
		const roleId = roleRow.rows[0]?.id_rol
			?? (await query<{ id_rol: number }>(`insert into artetours.roles (nombre, descripcion) values ('ADMINISTRADOR', 'Administrador del sistema') returning id_rol`)).rows[0]!.id_rol;
		await query(`insert into artetours.usuario_roles (id_usuario, id_rol) values ($1, $2) on conflict do nothing`, [created.rows[0]!.id_usuario, roleId]);
		await recordAuditLog({
			id_usuario: created.rows[0]!.id_usuario,
			rol_usuario: 'ADMINISTRADOR',
			accion: 'CONFIGURACION_INICIAL_ADMIN',
			entidad: 'usuarios',
			id_entidad: created.rows[0]!.id_usuario,
			detalle: { correo: email },
		});
		return res.status(201).json({ id_usuario: created.rows[0]!.id_usuario, correo: email, rol: 'ADMINISTRADOR' });
	}));
	router.get('/languages', asyncRoute(async (_req, res) => res.json(await deps.languages.list())));
	router.get('/public/tours', asyncRoute(async (req, res) => {
		const allTours = await deps.tours.list();
		return sendPaginatedOrAll(req, res, allTours.filter((t) => String((t as Record<string, unknown>).estado ?? 'ACTIVO') === 'ACTIVO'));
	}));
	router.get('/public/tours/:id/imagen', asyncRoute(async (req, res) => {
		const tourId = Number(req.params.id);
		if (!Number.isSafeInteger(tourId) || tourId <= 0) return res.status(400).end();
		const asset = await getTourPrimaryImageAsset(tourId);
		if (!asset) return res.status(404).end();
		if (asset.kind === 'binary') {
			res.setHeader('Content-Type', asset.mime);
			res.setHeader('Cache-Control', 'public, max-age=3600');
			return res.status(200).send(asset.buffer);
		}
		return res.redirect(asset.url);
	}));
	router.get('/public/departures', asyncRoute(async (req, res) => {
		const allDepartures = await deps.tourDepartures.list();
		return sendPaginatedOrAll(req, res, allDepartures.filter((d) => ['PROGRAMADA', 'DISPONIBLE'].includes(String((d as Record<string, unknown>).estado ?? 'PROGRAMADA'))));
	}));
	router.get('/public/categories', asyncRoute(async (req, res) => sendPaginatedOrAll(req, res, await deps.tourCategories.list())));
	router.get('/public/reviews', asyncRoute(async (req, res) => {
		const tourId = req.query.tourId ? Number(req.query.tourId) : null;
		const params: unknown[] = [];
		const whereTour = tourId && Number.isFinite(tourId) ? (params.push(tourId), `where rt.id_tour = $${params.length}`) : '';
		const result = await query(`
			select rt.id_resena, rt.id_tour, rt.id_reserva, rt.calificacion, rt.comentario,
				to_char(rt.fecha_creacion, 'YYYY-MM-DD') as fecha_creacion,
				coalesce(t.nombre, 'Tour ArteTours') as tour_nombre,
				trim(coalesce(u.nombre, '') || ' ' || coalesce(u.apellido, '')) as turista_nombre
			from artetours.resenas_tour rt
			left join artetours.tours t on t.id_tour = rt.id_tour
			left join artetours.turistas tu on tu.id_turista = rt.id_turista
			left join artetours.usuarios u on u.id_usuario = tu.id_turista
			${whereTour}
			order by rt.fecha_creacion desc
			limit 30
		`, params).catch(() => ({ rows: [] }));
		return res.json(result.rows);
	}));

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
	const receiptImage = raw({ type: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'], limit: '5mb' });
	const assertPaymentOwnerOrAdmin = async (req: AuthRequest, paymentId: number) => {
		if (hasRole(req.currentUser?.roles, 'ADMINISTRADOR')) return true;
		const ownerRes = await query<{ id_turista: number }>(
			`select r.id_turista
			 from artetours.abonos a
			 join artetours.ventas v on v.id_venta = a.id_venta
			 join artetours.reservas r on r.id_reserva = v.id_reserva
			 where a.id_abono = $1`,
			[paymentId],
		);
		if (!ownerRes.rows[0]) throw Object.assign(new Error('Abono no encontrado.'), { status: 404 });
		if (Number(ownerRes.rows[0].id_turista) !== Number(req.currentUser?.id_usuario)) {
			throw Object.assign(new Error('No tienes permiso para acceder al comprobante de otro turista.'), { status: 403 });
		}
		return true;
	};
	router.post('/payments/:id/comprobante', requireRoles('ADMINISTRADOR', 'TURISTA'), receiptImage, asyncRoute(async (req: AuthRequest, res) => {
		const paymentId = Number(req.params.id);
		if (!Number.isSafeInteger(paymentId) || paymentId <= 0) return res.status(400).json({ error: 'Id de abono inválido.' });
		await assertPaymentOwnerOrAdmin(req, paymentId);
		const mimeType = req.get('content-type')?.split(';')[0].trim().toLowerCase();
		const content = req.body;
		if (!Buffer.isBuffer(content) || !mimeType || content.length === 0) {
			return res.status(400).json({ error: 'Selecciona un archivo de comprobante válido (JPG, PNG, WEBP o PDF, máx. 5 MB).' });
		}
		if (content.length > 5 * 1024 * 1024) {
			return res.status(413).json({ error: 'El comprobante no puede superar los 5 MB.' });
		}

		const validFile = mimeType === 'image/jpeg'
			? content.length >= 3 && content[0] === 0xff && content[1] === 0xd8 && content[2] === 0xff
			: mimeType === 'image/png'
				? content.length >= 8 && content.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
				: mimeType === 'image/webp'
					? content.length >= 12 && content.toString('ascii', 0, 4) === 'RIFF' && content.toString('ascii', 8, 12) === 'WEBP'
					: mimeType === 'application/pdf'
						? content.length >= 4 && content.toString('ascii', 0, 4) === '%PDF'
						: false;
		if (!validFile) return res.status(415).json({ error: 'El comprobante debe ser una imagen JPG, PNG, WEBP o documento PDF válido.' });

		const saved = await deps.paymentReceipts.save(paymentId, mimeType, content);
		// Si un turista vuelve a subir comprobante de un abono rechazado, regresa a PENDIENTE para nueva revisión
		if (!hasRole(req.currentUser?.roles, 'ADMINISTRADOR')) {
			await query(
				`update artetours.abonos
				 set estado_aprobacion = 'PENDIENTE', motivo_rechazo = null, revisado_por = null, fecha_revision = null
				 where id_abono = $1 and coalesce(estado_aprobacion, 'PENDIENTE') = 'RECHAZADO'`,
				[paymentId],
			).catch(() => {});
		}
		return res.json(saved);
	}));
	router.get('/payments/:id/comprobante', requireRoles('ADMINISTRADOR', 'TURISTA'), asyncRoute(async (req: AuthRequest, res) => {
		const paymentId = Number(req.params.id);
		if (!Number.isSafeInteger(paymentId) || paymentId <= 0) return res.status(400).json({ error: 'Id de abono inválido.' });
		await assertPaymentOwnerOrAdmin(req, paymentId);
		const receipt = await deps.paymentReceipts.get(paymentId);
		if (!receipt) return res.status(404).json({ error: 'Este abono no tiene un comprobante guardado.' });
		res.setHeader('X-Content-Type-Options', 'nosniff');
		res.setHeader('Cache-Control', 'private, no-store');
		return res.type(receipt.mime_type).send(receipt.contenido);
	}));
	router.get('/payment-methods', requireRoles('ADMINISTRADOR', 'GUIA', 'TURISTA'), asyncRoute(async (_req, res) => res.json(await deps.paymentMethods.list())));
	router.get('/tours/:id/pricing-stats', requireRoles('ADMINISTRADOR', 'GUIA', 'TURISTA'), asyncRoute(async (req, res) => {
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

	// 1. GESTIÓN DE USUARIOS Y ROLES (VALIDADO POR PERMISOS GRANULARES CON AUDITORÍA)
	router.get('/users', requirePermission('users.read'), asyncRoute(users.list));
	router.get('/users/:id', requirePermission('users.read'), asyncRoute(users.get));
	router.post('/users', requirePermission('users.create'), asyncRoute(async (req: AuthRequest, res) => {
		const created = await deps.users.create(req.body);
		await recordAuditLog({
			id_usuario: req.currentUser?.id_usuario,
			rol_usuario: req.currentUser?.roles?.[0] ?? 'ADMINISTRADOR',
			accion: 'CREAR_USUARIO',
			entidad: 'usuarios',
			id_entidad: (created as unknown as Record<string, unknown>).id_usuario as number,
			detalle: { correo: req.body?.correo, rol_ids: req.body?.rol_ids },
		});
		return res.status(201).json(created);
	}));
	router.put('/users/:id', requirePermission('users.update'), asyncRoute(async (req: AuthRequest, res) => {
		const targetId = Number(req.params.id);
		const updated = await deps.users.update(targetId, req.body);
		await recordAuditLog({
			id_usuario: req.currentUser?.id_usuario,
			rol_usuario: req.currentUser?.roles?.[0] ?? 'ADMINISTRADOR',
			accion: 'ACTUALIZAR_USUARIO_Y_ROLES',
			entidad: 'usuarios',
			id_entidad: targetId,
			detalle: { estado: req.body?.estado, rol_ids: req.body?.rol_ids },
		});
		return res.json(updated);
	}));
	router.delete('/users/:id', requirePermission('users.deactivate'), asyncRoute(async (req: AuthRequest, res) => {
		const targetId = Number(req.params.id);
		const result = (await deps.users.remove(targetId)) as { action?: string; message?: string; record?: unknown } | undefined;
		await recordAuditLog({
			id_usuario: req.currentUser?.id_usuario,
			rol_usuario: req.currentUser?.roles?.[0] ?? 'ADMINISTRADOR',
			accion: result?.action === 'deactivated' ? 'DESACTIVAR_USUARIO_CON_ASOCIACIONES' : 'ELIMINAR_USUARIO',
			entidad: 'usuarios',
			id_entidad: targetId,
			detalle: result?.message ? { motivo: result.message } : undefined,
		});
		return res.status(200).json(result ?? { action: 'deleted', deleted: true });
	}));

	router.get('/roles', requirePermission('roles.read'), asyncRoute(roles.list));
	router.get('/roles/:id', requirePermission('roles.read'), asyncRoute(roles.get));
	router.post('/roles', requirePermission('roles.create'), asyncRoute(async (req: AuthRequest, res) => {
		const created = await deps.roles.create(req.body);
		await recordAuditLog({
			id_usuario: req.currentUser?.id_usuario,
			rol_usuario: req.currentUser?.roles?.[0] ?? 'ADMINISTRADOR',
			accion: 'CREAR_ROL',
			entidad: 'roles',
			id_entidad: (created as unknown as Record<string, unknown>).id_rol as number,
			detalle: { nombre: req.body?.nombre, permisos_ids: req.body?.permisos_ids },
		});
		return res.status(201).json(created);
	}));
	router.put('/roles/:id', requirePermission('roles.update'), asyncRoute(async (req: AuthRequest, res) => {
		const targetId = Number(req.params.id);
		const updated = await deps.roles.update(targetId, req.body);
		await recordAuditLog({
			id_usuario: req.currentUser?.id_usuario,
			rol_usuario: req.currentUser?.roles?.[0] ?? 'ADMINISTRADOR',
			accion: 'EDITAR_ROL_Y_PERMISOS',
			entidad: 'roles',
			id_entidad: targetId,
			detalle: { nombre: req.body?.nombre, permisos_ids: req.body?.permisos_ids },
		});
		return res.json(updated);
	}));
	router.delete('/roles/:id', requirePermission('roles.delete'), asyncRoute(roles.remove));

	// 2. GESTIÓN DE GUÍAS
	router.get('/guides', asyncRoute(async (req: AuthRequest, res) => {
		const all = await deps.guides.list();
		if (hasRole(req.currentUser?.roles, 'ADMINISTRADOR') || req.currentUser?.permisos?.includes('guides.read')) return sendPaginatedOrAll(req, res, all);
		if (hasRole(req.currentUser?.roles, 'GUIA')) {
			return sendPaginatedOrAll(req, res, all.filter((g) => Number((g as unknown as Record<string, unknown>).id_guia) === Number(req.currentUser?.id_usuario)));
		}
		return sendPaginatedOrAll(req, res, all.filter((g) => (g as unknown as Record<string, unknown>).activo !== false));
	}));
	router.get('/guides/:id', asyncRoute(async (req: AuthRequest, res) => {
		const targetId = Number(req.params.id);
		const canReadAll = hasRole(req.currentUser?.roles, 'ADMINISTRADOR') || req.currentUser?.permisos?.includes('guides.read');
		if (!canReadAll && targetId !== Number(req.currentUser?.id_usuario)) {
			return res.status(403).json({ error: 'No tienes permiso para consultar el perfil de otro guía.' });
		}
		return res.json(await deps.guides.get(targetId));
	}));
	router.post('/guides', requirePermission('guides.create'), asyncRoute(guides.create));
	router.put('/guides/:id', asyncRoute(async (req: AuthRequest, res) => {
		const targetId = Number(req.params.id);
		const canUpdateAll = hasRole(req.currentUser?.roles, 'ADMINISTRADOR') || req.currentUser?.permisos?.includes('guides.update');
		if (!canUpdateAll && targetId !== Number(req.currentUser?.id_usuario)) {
			return res.status(403).json({ error: 'Un guía solo puede editar su propio perfil.' });
		}
		return res.json(await deps.guides.update(targetId, req.body));
	}));
	router.delete('/guides/:id', requirePermission('guides.approve'), asyncRoute(guides.remove));
	router.post('/guides/:id/approve', requirePermission('guides.approve'), asyncRoute(async (req: AuthRequest, res) => {
		await ensureRbacSchema();
		const guideId = Number(req.params.id);
		await query(`update artetours.guias set estado_aprobacion = 'APROBADO', activo = true, disponibilidad = true where id_guia = $1`, [guideId]);
		await query(`update artetours.usuarios set estado = 'ACTIVO' where id_usuario = $1`, [guideId]);
		invalidateAuthProfileCache(guideId);
		await recordAuditLog({
			id_usuario: req.currentUser?.id_usuario,
			rol_usuario: 'ADMINISTRADOR',
			accion: 'APROBAR_GUIA',
			entidad: 'guias',
			id_entidad: guideId,
		});
		return res.json({ id_guia: guideId, estado_aprobacion: 'APROBADO', activo: true });
	}));
	router.post('/guides/:id/reject', requireRoles('ADMINISTRADOR'), requirePermission('guias:aprobar'), asyncRoute(async (req: AuthRequest, res) => {
		await ensureRbacSchema();
		const guideId = Number(req.params.id);
		await query(`update artetours.guias set estado_aprobacion = 'RECHAZADO', activo = false, disponibilidad = false where id_guia = $1`, [guideId]);
		invalidateAuthProfileCache(guideId);
		await recordAuditLog({
			id_usuario: req.currentUser?.id_usuario,
			rol_usuario: 'ADMINISTRADOR',
			accion: 'RECHAZAR_GUIA',
			entidad: 'guias',
			id_entidad: guideId,
			detalle: { motivo: req.body?.motivo ?? 'Rechazado por administración' },
		});
		return res.json({ id_guia: guideId, estado_aprobacion: 'RECHAZADO', activo: false });
	}));

	// 3. TOURS Y CATEGORÍAS
	router.get('/tours', asyncRoute(tours.list));
	router.get('/tours/:id', asyncRoute(tours.get));
	router.post('/tours', requirePermission('tours.create'), asyncRoute(tours.create));
	router.put('/tours/:id', requirePermission('tours.update'), asyncRoute(tours.update));
	router.delete('/tours/:id', requirePermission('tours.delete'), asyncRoute(tours.remove));

	router.get('/tour-categories', asyncRoute(tourCategories.list));
	router.get('/tour-categories/:id', asyncRoute(tourCategories.get));
	router.post('/tour-categories', requirePermission('categories.create'), asyncRoute(tourCategories.create));
	router.put('/tour-categories/:id', requirePermission('categories.update'), asyncRoute(tourCategories.update));
	router.delete('/tour-categories/:id', requirePermission('categories.delete'), asyncRoute(tourCategories.remove));

	// 4. SALIDAS DE TOURS
	router.get('/departures', asyncRoute(async (req: AuthRequest, res) => {
		const all = await deps.tourDepartures.list();
		if (hasRole(req.currentUser?.roles, 'ADMINISTRADOR', 'TURISTA') || req.currentUser?.permisos?.includes('departures.read')) return sendPaginatedOrAll(req, res, all);
		const guideId = Number(req.currentUser?.id_usuario);
		return sendPaginatedOrAll(req, res, all.filter((d) => Number((d as unknown as Record<string, unknown>).id_guia) === guideId));
	}));
	router.get('/departures/:id', asyncRoute(async (req: AuthRequest, res) => {
		const departure = await deps.tourDepartures.get(Number(req.params.id));
		if (hasRole(req.currentUser?.roles, 'GUIA') && !hasRole(req.currentUser?.roles, 'ADMINISTRADOR') && !req.currentUser?.permisos?.includes('departures.read')) {
			if (Number((departure as unknown as Record<string, unknown>).id_guia) !== Number(req.currentUser?.id_usuario)) {
				return res.status(403).json({ error: 'No puedes consultar una salida que no tienes asignada.' });
			}
		}
		return res.json(departure);
	}));
	router.post('/departures', requirePermission('departures.create'), asyncRoute(tourDepartures.create));
	router.put('/departures/:id', requirePermission('departures.update'), asyncRoute(tourDepartures.update));
	router.delete('/departures/:id', requirePermission('departures.delete'), asyncRoute(tourDepartures.remove));

	// 5. VENTAS Y ABONOS
	router.get('/sales', asyncRoute(async (req: AuthRequest, res) => {
		const all = (await deps.sales.list()) as unknown as Array<Record<string, unknown>>;
		if (hasRole(req.currentUser?.roles, 'ADMINISTRADOR') || req.currentUser?.permisos?.includes('sales.read')) return sendPaginatedOrAll(req, res, all);
		if (hasRole(req.currentUser?.roles, 'TURISTA')) {
			const myBookings = (await deps.bookings.list()) as unknown as Array<Record<string, unknown>>;
			const myBookingIds = new Set(
				myBookings
					.filter((b) => Number(b.id_turista) === Number(req.currentUser?.id_usuario))
					.map((b) => Number(b.id_reserva)),
			);
			return sendPaginatedOrAll(req, res, all.filter((s) => myBookingIds.has(Number(s.id_reserva))));
		}
		return res.status(403).json({ error: 'Acceso denegado: tu rol no cuenta con el permiso sales.read.' });
	}));
	router.get('/sales/:id', requirePermission('sales.read'), asyncRoute(sales.get));
	router.post('/sales', requirePermission('sales.create'), asyncRoute(sales.create));
	router.put('/sales/:id', requirePermission('sales.update'), asyncRoute(sales.update));
	router.delete('/sales/:id', requirePermission('sales.void'), asyncRoute(sales.remove));

	router.get('/payments', asyncRoute(async (req: AuthRequest, res) => {
		const all = (await deps.payments.list()) as unknown as Array<Record<string, unknown>>;
		const isTouristOnly = hasRole(req.currentUser?.roles, 'TURISTA') && !hasRole(req.currentUser?.roles, 'ADMINISTRADOR');
		if (!isTouristOnly && (hasRole(req.currentUser?.roles, 'ADMINISTRADOR') || req.currentUser?.permisos?.includes('payments.read'))) {
			return sendPaginatedOrAll(req, res, all);
		}
		if (hasRole(req.currentUser?.roles, 'TURISTA')) {
			const myBookings = (await deps.bookings.list()) as unknown as Array<Record<string, unknown>>;
			const myBookingIds = new Set(
				myBookings
					.filter((b) => Number(b.id_turista) === Number(req.currentUser?.id_usuario))
					.map((b) => Number(b.id_reserva)),
			);
			const allSales = (await deps.sales.list()) as unknown as Array<Record<string, unknown>>;
			const mySaleIds = new Set(
				allSales.filter((s) => myBookingIds.has(Number(s.id_reserva))).map((s) => Number(s.id_venta)),
			);
			return sendPaginatedOrAll(req, res, all.filter((p) => mySaleIds.has(Number(p.id_venta))));
		}
		return res.status(403).json({ error: 'Acceso denegado: tu rol no cuenta con el permiso payments.read.' });
	}));
	router.get('/payments/:id', requirePermission('payments.read'), asyncRoute(payments.get));
	router.post('/payments', requirePermission('payments.create'), asyncRoute(payments.create));
	router.put('/payments/:id', requirePermission('payments.update'), asyncRoute(payments.update));
	router.patch('/payments/:id/revision', requireRoles('ADMINISTRADOR'), requirePermission('payments.update'), asyncRoute(async (req: AuthRequest, res) => {
		const paymentId = Number(req.params.id);
		if (!Number.isSafeInteger(paymentId) || paymentId <= 0) return res.status(400).json({ error: 'Id de abono inválido.' });
		const decision = String(req.body?.decision ?? '').trim().toUpperCase();
		if (decision !== 'APROBADO' && decision !== 'RECHAZADO') {
			return res.status(400).json({ error: 'La decisión debe ser APROBADO o RECHAZADO.' });
		}
		if (!deps.payments.review) return res.status(501).json({ error: 'Revisión de pagos no disponible.' });
		const updated = await deps.payments.review(
			paymentId,
			decision,
			req.currentUser?.id_usuario ?? null,
			req.body?.motivo_rechazo ?? null,
		);
		await recordAuditLog({
			id_usuario: req.currentUser?.id_usuario,
			rol_usuario: 'ADMINISTRADOR',
			accion: decision === 'APROBADO' ? 'APROBAR_PAGO' : 'RECHAZAR_PAGO',
			entidad: 'abonos',
			id_entidad: paymentId,
			detalle: {
				decision,
				motivo_rechazo: req.body?.motivo_rechazo ?? null,
				venta_estado: updated.venta_estado,
				reserva_estado: updated.reserva_estado,
			},
		});
		return res.json(updated);
	}));
	router.delete('/payments/:id', requirePermission('payments.delete'), asyncRoute(payments.remove));

	// 6. CLIENTES
	router.get('/clients', asyncRoute(async (req: AuthRequest, res) => {
		const all = await deps.clients.list();
		const isTouristOnly = hasRole(req.currentUser?.roles, 'TURISTA') && !hasRole(req.currentUser?.roles, 'ADMINISTRADOR');
		if (!isTouristOnly && (hasRole(req.currentUser?.roles, 'ADMINISTRADOR', 'GUIA') || req.currentUser?.permisos?.includes('clients.read'))) {
			return sendPaginatedOrAll(req, res, all);
		}
		const own = all.filter((c) => Number((c as unknown as Record<string, unknown>).id_turista) === Number(req.currentUser?.id_usuario));
		return sendPaginatedOrAll(req, res, own);
	}));
	router.get('/clients/:id', asyncRoute(async (req: AuthRequest, res) => {
		const targetId = Number(req.params.id);
		const canReadAll = hasRole(req.currentUser?.roles, 'ADMINISTRADOR', 'GUIA') || req.currentUser?.permisos?.includes('clients.read');
		if (!canReadAll && targetId !== Number(req.currentUser?.id_usuario)) {
			return res.status(403).json({ error: 'No puedes consultar datos privados de otro turista.' });
		}
		return res.json(await deps.clients.get(targetId));
	}));
	router.post('/clients', requirePermission('clients.create'), asyncRoute(clients.create));
	router.put('/clients/:id', asyncRoute(async (req: AuthRequest, res) => {
		const targetId = Number(req.params.id);
		const canUpdateAll = hasRole(req.currentUser?.roles, 'ADMINISTRADOR') || req.currentUser?.permisos?.includes('clients.update');
		if (!canUpdateAll && targetId !== Number(req.currentUser?.id_usuario)) {
			return res.status(403).json({ error: 'Solo puedes actualizar tu propia información personal.' });
		}
		return res.json(await deps.clients.update(targetId, req.body));
	}));
	router.delete('/clients/:id', requirePermission('clients.delete'), asyncRoute(clients.remove));

	// 7. RESERVAS
	router.get('/bookings', asyncRoute(async (req: AuthRequest, res) => {
		const all = await deps.bookings.list();
		const userId = Number(req.currentUser?.id_usuario);
		const isAdmin = hasRole(req.currentUser?.roles, 'ADMINISTRADOR');
		const isGuide = hasRole(req.currentUser?.roles, 'GUIA');
		const isTourist = hasRole(req.currentUser?.roles, 'TURISTA');
		if (isAdmin) return sendPaginatedOrAll(req, res, all);
		if (isTourist) {
			return sendPaginatedOrAll(req, res, all.filter((b) => Number((b as unknown as Record<string, unknown>).id_turista) === userId));
		}
		if (isGuide) {
			const myDepartures = (await deps.tourDepartures.list())
				.filter((d) => Number((d as unknown as Record<string, unknown>).id_guia) === userId)
				.map((d) => Number((d as unknown as Record<string, unknown>).id_salida));
			const set = new Set(myDepartures);
			return sendPaginatedOrAll(req, res, all.filter((b) => set.has(Number((b as unknown as Record<string, unknown>).id_salida))));
		}
		if (req.currentUser?.permisos?.includes('bookings.read')) return sendPaginatedOrAll(req, res, all);
		return sendPaginatedOrAll(req, res, all.filter((b) => Number((b as unknown as Record<string, unknown>).id_turista) === userId));
	}));
	router.get('/bookings/:id', asyncRoute(async (req: AuthRequest, res) => {
		const booking = (await deps.bookings.get(Number(req.params.id))) as unknown as Record<string, unknown>;
		const userId = Number(req.currentUser?.id_usuario);
		if (hasRole(req.currentUser?.roles, 'ADMINISTRADOR')) return res.json(booking);
		if (hasRole(req.currentUser?.roles, 'TURISTA')) {
			if (Number(booking.id_turista) !== userId) {
				return res.status(403).json({ error: 'No tienes permiso para consultar la reserva de otro turista.' });
			}
			return res.json(booking);
		}
		if (hasRole(req.currentUser?.roles, 'GUIA')) {
			const dep = (await deps.tourDepartures.get(Number(booking.id_salida))) as unknown as Record<string, unknown>;
			if (Number(dep?.id_guia) !== userId) {
				return res.status(403).json({ error: 'No tienes permiso para consultar reservas de salidas que no tienes asignadas.' });
			}
			return res.json(booking);
		}
		if (req.currentUser?.permisos?.includes('bookings.read')) return res.json(booking);
		return res.status(403).json({ error: 'No tienes permiso para consultar esta reserva.' });
	}));
	router.post('/bookings', requirePermission('bookings.create'), asyncRoute(async (req: AuthRequest, res) => {
		const isInternal = hasRole(req.currentUser?.roles, 'ADMINISTRADOR') || !hasRole(req.currentUser?.roles, 'TURISTA');
		const payload = isInternal && req.body?.id_turista ? req.body : { ...req.body, id_turista: Number(req.currentUser?.id_usuario) };
		const created = await deps.bookings.create(payload);
		return res.status(201).json(created);
	}));
	router.put('/bookings/:id', asyncRoute(async (req: AuthRequest, res) => {
		const bookingId = Number(req.params.id);
		const canUpdateAll = hasRole(req.currentUser?.roles, 'ADMINISTRADOR') || req.currentUser?.permisos?.includes('bookings.update');
		if (!canUpdateAll) {
			const current = (await deps.bookings.get(bookingId)) as unknown as Record<string, unknown>;
			if (Number(current.id_turista) !== Number(req.currentUser?.id_usuario)) {
				return res.status(403).json({ error: 'No puedes modificar ni cancelar la reserva de otro cliente.' });
			}
			if (req.body?.estado && req.body.estado !== 'CANCELADA') {
				return res.status(403).json({ error: 'El turista solo está autorizado a cancelar su propia reserva.' });
			}
		}
		const body = req.body?.estado === 'CANCELADA'
			? { ...req.body, anulada_por: Number(req.currentUser?.id_usuario) || null }
			: req.body;
		const updated = await deps.bookings.update(bookingId, body);
		if (req.body?.estado === 'CANCELADA') {
			await recordAuditLog({
				id_usuario: req.currentUser?.id_usuario,
				rol_usuario: (req.currentUser?.roles ?? [])[0] ?? 'USUARIO',
				accion: 'ANULAR_RESERVA',
				entidad: 'reservas',
				id_entidad: bookingId,
				detalle: { motivo_cancelacion: req.body?.motivo_cancelacion || 'Sin motivo especificado' },
			});
		}
		return res.json(updated);
	}));
	router.delete('/bookings/:id', requirePermission('bookings.cancel'), asyncRoute(async (req: AuthRequest, res) => {
		const bookingId = Number(req.params.id);
		const motivo = typeof req.body?.motivo_cancelacion === 'string' ? req.body.motivo_cancelacion : undefined;
		const result = deps.bookings.cancel
			? await deps.bookings.cancel(bookingId, req.currentUser?.id_usuario ?? null, motivo)
			: await deps.bookings.remove(bookingId);
		await recordAuditLog({
			id_usuario: req.currentUser?.id_usuario,
			rol_usuario: (req.currentUser?.roles ?? [])[0] ?? 'USUARIO',
			accion: 'ANULAR_RESERVA',
			entidad: 'reservas',
			id_entidad: bookingId,
			detalle: { motivo_cancelacion: motivo || 'Anulada desde el sistema' },
		});
		return res.status(200).json(result);
	}));

	// 8. ENDPOINTS OPERATIVOS DEL MÓDULO GUÍA (/guia/*)
	let guideSalidaSchemaEnsured = false;
	const ensureGuideSalidaSchema = async () => {
		if (guideSalidaSchemaEnsured) return;
		await query(`
			do $$
			begin
				if not exists (
					select 1
					from pg_enum e
					join pg_type t on t.oid = e.enumtypid
					join pg_namespace n on n.oid = t.typnamespace
					where n.nspname = 'artetours'
					  and t.typname = 'estado_salida'
					  and e.enumlabel = 'EN_CURSO'
				) then
					alter type artetours.estado_salida add value 'EN_CURSO';
				end if;
			end $$;
		`).catch(() => {});
		await query(`
			alter table artetours.salidas_tour
			add column if not exists iniciada_en timestamptz null,
			add column if not exists finalizada_en timestamptz null,
			add column if not exists iniciada_por bigint null references artetours.usuarios(id_usuario) on delete set null,
			add column if not exists finalizada_por bigint null references artetours.usuarios(id_usuario) on delete set null
		`).catch(() => {});
		guideSalidaSchemaEnsured = true;
	};

	router.get('/guia/resumen', requireRoles('GUIA', 'ADMINISTRADOR'), asyncRoute(async (req: AuthRequest, res) => {
		await ensureRbacSchema();
		await ensureGuideSalidaSchema();
		const guideId = Number(req.query.id_guia && hasRole(req.currentUser?.roles, 'ADMINISTRADOR') ? req.query.id_guia : req.currentUser?.id_usuario);
		const allDepartures = (await deps.tourDepartures.list()) as unknown as Array<Record<string, unknown>>;
		const assignedDepartures = allDepartures.filter((d) => Number(d.id_guia) === guideId);
		const assignedTourIds = new Set(assignedDepartures.map((d) => Number(d.id_tour)));
		const allTours = (await deps.tours.list()) as unknown as Array<Record<string, unknown>>;
		const assignedTours = allTours.filter((t) => assignedTourIds.has(Number(t.id_tour)));
		const assignedDepartureIds = new Set(assignedDepartures.map((d) => Number(d.id_salida)));
		const allBookings = (await deps.bookings.list()) as unknown as Array<Record<string, unknown>>;
		const bookingsForGuide = allBookings.filter((b) => assignedDepartureIds.has(Number(b.id_salida)) && b.estado !== 'CANCELADA');

		const novedadesResult = await query(`
			select n.id_novedad, n.id_salida, n.id_guia, n.tipo, n.descripcion,
			       to_char(n.fecha_reporte, 'YYYY-MM-DD HH24:MI') as fecha_reporte
			from artetours.salida_novedades n
			join artetours.salidas_tour s on s.id_salida = n.id_salida
			where s.id_guia = $1
			order by n.fecha_reporte desc
			limit 100
		`, [guideId]);

		return res.json({
			id_guia: guideId,
			tours: assignedTours,
			salidas: assignedDepartures,
			reservas: bookingsForGuide,
			novedades: novedadesResult.rows,
		});
	}));

	router.patch('/guia/salidas/:id/estado', requireRoles('GUIA', 'ADMINISTRADOR'), requirePermission('departures.update'), asyncRoute(async (req: AuthRequest, res) => {
		await ensureGuideSalidaSchema();
		const salidaId = Number(req.params.id);
		const nuevoEstado = String(req.body?.estado ?? '').trim().toUpperCase();
		const isAdmin = hasRole(req.currentUser?.roles, 'ADMINISTRADOR');
		const allowedStates = isAdmin
			? ['PROGRAMADA', 'DISPONIBLE', 'COMPLETA', 'EN_CURSO', 'FINALIZADA', 'CANCELADA']
			: ['EN_CURSO', 'FINALIZADA'];
		if (!allowedStates.includes(nuevoEstado)) {
			return res.status(400).json({
				error: isAdmin
					? 'Estado de salida no válido.'
					: 'Como guía solo puedes iniciar (EN_CURSO) o finalizar (FINALIZADA) tus salidas asignadas.',
			});
		}

		const salida = (await deps.tourDepartures.get(salidaId)) as unknown as Record<string, unknown>;
		if (!isAdmin && Number(salida.id_guia) !== Number(req.currentUser?.id_usuario)) {
			return res.status(403).json({ error: 'Solo puedes operar sobre las salidas que tienes asignadas.' });
		}

		const estadoActual = String(salida.estado ?? '').toUpperCase();
		if (nuevoEstado === 'EN_CURSO') {
			if (estadoActual === 'EN_CURSO') {
				return res.status(400).json({ error: 'Esta salida ya se encuentra en curso.' });
			}
			if (estadoActual === 'FINALIZADA') {
				return res.status(400).json({ error: 'No puedes iniciar una salida que ya fue finalizada.' });
			}
			if (estadoActual === 'CANCELADA') {
				return res.status(400).json({ error: 'No puedes iniciar una salida cancelada.' });
			}
			if (!['PROGRAMADA', 'DISPONIBLE', 'COMPLETA'].includes(estadoActual)) {
				return res.status(400).json({ error: `No se puede iniciar una salida desde el estado ${estadoActual}.` });
			}
		} else if (nuevoEstado === 'FINALIZADA') {
			if (estadoActual === 'FINALIZADA') {
				return res.status(400).json({ error: 'Esta salida ya fue finalizada.' });
			}
			if (estadoActual !== 'EN_CURSO') {
				return res.status(400).json({
					error: 'No puedes finalizar una salida sin haberla iniciado primero. Inicia el recorrido antes de finalizarlo.',
				});
			}
		}

		const observaciones = req.body?.observaciones !== undefined ? req.body.observaciones : salida.observaciones;
		if (nuevoEstado === 'EN_CURSO') {
			await query(
				`update artetours.salidas_tour
				 set estado = 'EN_CURSO',
				     iniciada_en = coalesce(iniciada_en, current_timestamp),
				     iniciada_por = coalesce(iniciada_por, $2),
				     observaciones = $3
				 where id_salida = $1`,
				[salidaId, req.currentUser?.id_usuario ?? null, observaciones ?? null],
			);
		} else if (nuevoEstado === 'FINALIZADA') {
			await query(
				`update artetours.salidas_tour
				 set estado = 'FINALIZADA',
				     finalizada_en = coalesce(finalizada_en, current_timestamp),
				     finalizada_por = coalesce(finalizada_por, $2),
				     observaciones = $3
				 where id_salida = $1`,
				[salidaId, req.currentUser?.id_usuario ?? null, observaciones ?? null],
			);
		} else {
			await deps.tourDepartures.update(salidaId, {
				...salida,
				estado: nuevoEstado as never,
				observaciones,
			});
		}

		const updated = await deps.tourDepartures.get(salidaId);
		await recordAuditLog({
			id_usuario: req.currentUser?.id_usuario,
			rol_usuario: isAdmin ? 'ADMINISTRADOR' : 'GUIA',
			accion: nuevoEstado === 'EN_CURSO' ? 'INICIAR_SALIDA' : nuevoEstado === 'FINALIZADA' ? 'FINALIZAR_SALIDA' : 'ACTUALIZAR_ESTADO_SALIDA',
			entidad: 'salidas_tour',
			id_entidad: salidaId,
			detalle: { estado_anterior: estadoActual, estado_nuevo: nuevoEstado },
		});
		return res.json(updated);
	}));

	router.patch('/guia/participantes/:id/asistencia', requireRoles('GUIA', 'ADMINISTRADOR'), asyncRoute(async (req: AuthRequest, res) => {
		await ensureRbacSchema();
		const participanteId = Number(req.params.id);
		const check = await query<{ id_guia: number }>(`
			select s.id_guia
			from artetours.reserva_participantes rp
			join artetours.reservas r on r.id_reserva = rp.id_reserva
			join artetours.salidas_tour s on s.id_salida = r.id_salida
			where rp.id_participante = $1
		`, [participanteId]);
		if (!check.rows[0]) return res.status(404).json({ error: 'Participante no encontrado.' });
		if (!hasRole(req.currentUser?.roles, 'ADMINISTRADOR') && Number(check.rows[0].id_guia) !== Number(req.currentUser?.id_usuario)) {
			return res.status(403).json({ error: 'No puedes registrar asistencia en una salida que no tienes asignada.' });
		}
		const asistio = Boolean(req.body?.asistio);
		const novedad = req.body?.novedad_participante != null ? String(req.body.novedad_participante) : null;
		const updated = await query(`
			update artetours.reserva_participantes
			set asistio = $2, novedad_participante = coalesce($3, novedad_participante)
			where id_participante = $1
			returning *
		`, [participanteId, asistio, novedad]);
		return res.json(updated.rows[0]);
	}));

	router.post('/guia/checkin-codigo', requireRoles('GUIA', 'ADMINISTRADOR'), asyncRoute(async (req: AuthRequest, res) => {
		await ensureRbacSchema();
		const rawCode = String(req.body?.codigo ?? '').trim();
		if (!rawCode) {
			return res.status(400).json({ error: 'Ingresa o escanea un código de reserva válido (ej: RES-2026-0001).' });
		}
		// Soporta tanto código directo ("RES-2026-0011") como payload QR ("ARTETOURS|RES-2026-0011|R:11")
		let extractedCode = rawCode.toUpperCase();
		if (extractedCode.startsWith('ARTETOURS|')) {
			const parts = extractedCode.split('|');
			extractedCode = String(parts[1] ?? '').trim();
		}
		const bookingRes = await query<{
			id_reserva: number;
			codigo_reserva: string;
			estado: string;
			id_salida: number;
			id_guia: number;
			fecha_salida: string;
			hora_salida: string;
			tour_nombre: string;
			punto_encuentro: string;
			turista_nombre: string;
			venta_estado: string;
			total: number;
			abonado_aprobado: number;
		}>(`
			select r.id_reserva, r.codigo_reserva, r.estado::text as estado,
				r.id_salida, s.id_guia,
				to_char(s.fecha_salida, 'YYYY-MM-DD') as fecha_salida,
				to_char(s.hora_salida, 'HH24:MI') as hora_salida,
				coalesce(t.nombre, '') as tour_nombre,
				coalesce(t.punto_encuentro, '') as punto_encuentro,
				trim(coalesce(u.nombre, '') || ' ' || coalesce(u.apellido, '')) as turista_nombre,
				coalesce(v.estado::text, 'PENDIENTE') as venta_estado,
				coalesce(v.total, r.total)::float8 as total,
				coalesce((
					select sum(a.monto)::float8
					from artetours.abonos a
					where v.id_venta is not null
						and a.id_venta = v.id_venta
						and coalesce(a.estado_aprobacion, 'APROBADO') = 'APROBADO'
				), 0)::float8 as abonado_aprobado
			from artetours.reservas r
			join artetours.salidas_tour s on s.id_salida = r.id_salida
			left join artetours.tours t on t.id_tour = s.id_tour
			left join artetours.turistas tu on tu.id_turista = r.id_turista
			left join artetours.usuarios u on u.id_usuario = tu.id_turista
			left join artetours.ventas v on v.id_reserva = r.id_reserva
			where upper(trim(r.codigo_reserva)) = $1
			limit 1
		`, [extractedCode]);

		const booking = bookingRes.rows[0];
		if (!booking) {
			return res.status(404).json({ error: `No se encontró ninguna reserva con el código "${extractedCode}".` });
		}
		const isAdmin = hasRole(req.currentUser?.roles, 'ADMINISTRADOR');
		if (!isAdmin && Number(booking.id_guia) !== Number(req.currentUser?.id_usuario)) {
			return res.status(403).json({ error: 'Esta reserva pertenece a una salida asignada a otro guía.' });
		}
		if (String(booking.estado).toUpperCase() === 'CANCELADA') {
			return res.status(400).json({ error: `La reserva ${booking.codigo_reserva} está CANCELADA y no puede abordar.` });
		}

		// Marcar asistencia de todos los participantes de la reserva
		let participantsRes = await query(`
			update artetours.reserva_participantes
			set asistio = true
			where id_reserva = $1
			returning *
		`, [booking.id_reserva]);

		// Si la reserva no tenía fichas en reserva_participantes, crear la del titular con asistio = true
		if (participantsRes.rows.length === 0) {
			const parts = String(booking.turista_nombre || 'Turista').trim().split(/\s+/);
			const nombres = parts[0] || 'Turista';
			const apellidos = parts.slice(1).join(' ') || 'Titular';
			participantsRes = await query(`
				insert into artetours.reserva_participantes (id_reserva, nombres, apellidos, es_titular, asistio)
				values ($1, $2, $3, true, true)
				returning *
			`, [booking.id_reserva, nombres, apellidos]);
		}

		await recordAuditLog({
			id_usuario: req.currentUser?.id_usuario,
			rol_usuario: isAdmin ? 'ADMINISTRADOR' : 'GUIA',
			accion: 'CHECKIN_QR_RESERVA',
			entidad: 'reservas',
			id_entidad: booking.id_reserva,
			detalle: { codigo_reserva: booking.codigo_reserva, participantes: participantsRes.rows.length },
		});

		const saldo = Math.max(0, Number(booking.total ?? 0) - Number(booking.abonado_aprobado ?? 0));
		return res.json({
			id_reserva: Number(booking.id_reserva),
			codigo_reserva: booking.codigo_reserva,
			tour_nombre: booking.tour_nombre,
			fecha_salida: booking.fecha_salida,
			hora_salida: booking.hora_salida,
			punto_encuentro: booking.punto_encuentro,
			turista_nombre: booking.turista_nombre,
			venta_estado: saldo === 0 && Number(booking.total ?? 0) > 0 ? 'PAGADA' : booking.venta_estado,
			pagado: saldo === 0 && Number(booking.total ?? 0) > 0,
			saldo,
			participantes: participantsRes.rows,
		});
	}));

	router.post('/guia/salidas/:id/novedades', requireRoles('GUIA', 'ADMINISTRADOR'), asyncRoute(async (req: AuthRequest, res) => {
		await ensureRbacSchema();
		const salidaId = Number(req.params.id);
		const salida = (await deps.tourDepartures.get(salidaId)) as unknown as Record<string, unknown>;
		const isAdmin = hasRole(req.currentUser?.roles, 'ADMINISTRADOR');
		if (!isAdmin && Number(salida.id_guia) !== Number(req.currentUser?.id_usuario)) {
			return res.status(403).json({ error: 'No puedes registrar novedades en una salida que no tienes asignada.' });
		}
		if (String(salida.estado ?? '').toUpperCase() === 'CANCELADA') {
			return res.status(400).json({ error: 'No se pueden reportar novedades sobre una salida cancelada.' });
		}
		const descripcion = String(req.body?.descripcion ?? '').trim();
		const tipoRaw = String(req.body?.tipo ?? 'OPERATIVA').trim().toUpperCase();
		const allowedTypes = ['OPERATIVA', 'CLIMA', 'SEGURIDAD', 'PARTICIPANTE', 'OTRA'];
		const tipo = allowedTypes.includes(tipoRaw) ? tipoRaw : 'OPERATIVA';
		if (descripcion.length < 5) {
			return res.status(400).json({ error: 'Describe la novedad con al menos 5 caracteres.' });
		}
		const inserted = await query(`
			insert into artetours.salida_novedades (id_salida, id_guia, tipo, descripcion)
			values ($1, $2, $3, $4)
			returning id_novedad, id_salida, id_guia, tipo, descripcion, to_char(fecha_reporte, 'YYYY-MM-DD HH24:MI') as fecha_reporte
		`, [salidaId, req.currentUser?.id_usuario, tipo, descripcion]);
		await recordAuditLog({
			id_usuario: req.currentUser?.id_usuario,
			rol_usuario: isAdmin ? 'ADMINISTRADOR' : 'GUIA',
			accion: 'REPORTAR_NOVEDAD_SALIDA',
			entidad: 'salidas_tour',
			id_entidad: salidaId,
			detalle: { tipo, descripcion },
		});
		return res.status(201).json(inserted.rows[0]);
	}));

	// 9. ENDPOINTS DEL PORTAL TURISTA (/turista/*)
	router.get('/turista/mis-pagos', requireRoles('TURISTA', 'ADMINISTRADOR'), asyncRoute(async (req: AuthRequest, res) => {
		await query(`
			alter table artetours.abonos
			add column if not exists estado_aprobacion varchar(20) not null default 'APROBADO',
			add column if not exists motivo_rechazo text null,
			add column if not exists revisado_por bigint null references artetours.usuarios(id_usuario) on delete set null,
			add column if not exists fecha_revision timestamptz null
		`).catch(() => {});
		const userId = Number(req.currentUser?.id_usuario);
		const result = await query(`
			select v.id_venta, r.id_reserva,
			       coalesce(v.numero_venta, 'PENDIENTE-' || r.codigo_reserva) as numero_venta,
			       to_char(coalesce(v.fecha_venta, r.fecha_reserva), 'YYYY-MM-DD') as fecha_venta,
			       coalesce(v.subtotal, r.subtotal)::float8 as subtotal,
			       coalesce(v.impuestos, 0)::float8 as impuestos,
			       coalesce(v.descuento, r.descuento)::float8 as descuento,
			       coalesce(v.total, r.total)::float8 as total,
			       coalesce(v.estado::text, 'PENDIENTE') as estado,
			       r.estado::text as reserva_estado,
			       r.observaciones,
			       r.codigo_reserva, t.nombre as tour_nombre,
			       coalesce(t.punto_encuentro, '') as punto_encuentro,
			       coalesce(t.destino, '') as destino,
			       to_char(s.fecha_salida, 'YYYY-MM-DD') as salida_fecha,
			       coalesce(to_char(s.hora_salida, 'HH24:MI'), '') as salida_hora,
			       trim(coalesce(ug.nombre, '') || ' ' || coalesce(ug.apellido, '')) as guia_nombre,
			       r.cantidad_adultos, r.cantidad_ninos,
			       coalesce(
			           (select json_agg(json_build_object(
			               'id_participante', rp.id_participante,
			               'nombres', rp.nombres,
			               'apellidos', rp.apellidos,
			               'es_titular', rp.es_titular,
			               'asistio', coalesce(rp.asistio, false)
			           ) order by rp.es_titular desc, rp.id_participante asc)
			           from artetours.reserva_participantes rp
			           where rp.id_reserva = r.id_reserva),
			           '[]'::json
			       ) as participantes,
			       coalesce(
			           (select json_agg(json_build_object(
			               'id_abono', a.id_abono,
			               'fecha_abono', to_char(a.fecha_abono, 'YYYY-MM-DD'),
			               'monto', a.monto::float8,
			               'estado_aprobacion', coalesce(a.estado_aprobacion, 'APROBADO'),
			               'motivo_rechazo', a.motivo_rechazo,
			               'referencia', a.referencia,
			               'comprobante_url', a.comprobante_url,
			               'tiene_comprobante', (ca.id_abono is not null or coalesce(a.comprobante_url, '') <> ''),
			               'comprobante_mime', ca.mime_type,
			               'metodo_pago', mp.nombre
			           ) order by a.id_abono desc)
			           from artetours.abonos a
			           left join artetours.comprobantes_abono ca on ca.id_abono = a.id_abono
			           left join artetours.metodos_pago mp on mp.id_metodo_pago = a.id_metodo_pago
			           where v.id_venta is not null and a.id_venta = v.id_venta),
			           '[]'::json
			       ) as abonos
			from artetours.reservas r
			left join artetours.ventas v on v.id_reserva = r.id_reserva
			left join artetours.salidas_tour s on s.id_salida = r.id_salida
			left join artetours.tours t on t.id_tour = s.id_tour
			left join artetours.guias g on g.id_guia = s.id_guia
			left join artetours.usuarios ug on ug.id_usuario = g.id_guia
			where r.id_turista = $1
			  and r.estado <> 'CANCELADA'
			order by r.id_reserva desc
		`, [userId]);
		return res.json(result.rows);
	}));

	router.post('/turista/pagos', requireRoles('TURISTA', 'ADMINISTRADOR'), asyncRoute(async (req: AuthRequest, res) => {
		const userId = Number(req.currentUser?.id_usuario);
		const idReserva = Number(req.body?.id_reserva);
		const monto = Number(req.body?.monto);
		const idMetodoPago = Number(req.body?.id_metodo_pago || 4);
		const referencia = String(req.body?.referencia ?? '').trim();
		const observaciones = req.body?.observaciones ? String(req.body.observaciones).trim() : null;

		if (!Number.isSafeInteger(idReserva) || idReserva <= 0) {
			return res.status(400).json({ error: 'Selecciona una reserva válida.' });
		}
		if (!Number.isFinite(monto) || monto <= 0) {
			return res.status(400).json({ error: 'Ingresa un monto de pago mayor a cero.' });
		}

		const bookingRes = await query<{ id_reserva: number; id_turista: number; estado: string; subtotal: number; descuento: number; total: number }>(
			`select id_reserva, id_turista, estado::text as estado, subtotal::float8, descuento::float8, total::float8
			 from artetours.reservas
			 where id_reserva = $1`,
			[idReserva],
		);
		const booking = bookingRes.rows[0];
		if (!booking) return res.status(404).json({ error: 'Reserva no encontrada.' });
		if (!hasRole(req.currentUser?.roles, 'ADMINISTRADOR') && Number(booking.id_turista) !== userId) {
			return res.status(403).json({ error: 'Solo puedes registrar pagos sobre tus propias reservas.' });
		}
		if (booking.estado === 'CANCELADA') {
			return res.status(400).json({ error: 'No puedes registrar pagos sobre una reserva anulada.' });
		}

		let saleRes = await query<{ id_venta: number; total: number; estado: string; abonado_aprobado: number }>(
			`select v.id_venta, v.total::float8 as total, v.estado::text as estado,
				coalesce((
					select sum(a.monto)::float8
					from artetours.abonos a
					where a.id_venta = v.id_venta
					  and coalesce(a.estado_aprobacion, 'APROBADO') = 'APROBADO'
				), 0)::float8 as abonado_aprobado
			 from artetours.ventas v
			 where v.id_reserva = $1`,
			[idReserva],
		);
		const existingSale = saleRes.rows[0];
		if (
			existingSale &&
			(existingSale.estado === 'PAGADA' ||
				(existingSale.total > 0 && existingSale.abonado_aprobado >= existingSale.total))
		) {
			return res.status(400).json({ error: '¡Esta reserva ya tiene su pago completado al 100%!' });
		}
		let idVenta = existingSale?.id_venta;
		if (!idVenta) {
			const createdSale = (await deps.sales.create({
				id_reserva: idReserva,
				fecha_venta: new Date().toISOString().slice(0, 10),
				subtotal: booking.subtotal,
				impuestos: 0,
				descuento: booking.descuento,
				total: booking.total,
				estado: 'PENDIENTE',
				observaciones: 'Venta generada automáticamente al reportar pago del turista',
			})) as Record<string, unknown>;
			idVenta = Number(createdSale.id_venta);
		}

		const createdPayment = await deps.payments.create({
			id_venta: idVenta,
			id_metodo_pago: idMetodoPago,
			monto,
			referencia: referencia || null,
			observaciones,
			fecha_abono: new Date().toISOString().slice(0, 10),
			estado_aprobacion: 'PENDIENTE',
		});

		await recordAuditLog({
			id_usuario: req.currentUser?.id_usuario,
			rol_usuario: 'TURISTA',
			accion: 'REGISTRAR_PAGO_TURISTA',
			entidad: 'abonos',
			id_entidad: Number((createdPayment as Record<string, unknown>).id_abono),
			detalle: { id_reserva: idReserva, id_venta: idVenta, monto, estado_aprobacion: 'PENDIENTE' },
		});
		return res.status(201).json(createdPayment);
	}));

	// 9B. RESEÑAS DEL TURISTA (POST-TOUR)
	router.get('/turista/mis-resenas', requireRoles('TURISTA', 'ADMINISTRADOR'), asyncRoute(async (req: AuthRequest, res) => {
		const userId = Number(req.currentUser?.id_usuario);
		const [tourRes, guideRes] = await Promise.all([
			query(
				`select id_resena, id_tour, id_reserva, calificacion, comentario, to_char(fecha_creacion, 'YYYY-MM-DD') as fecha_creacion
				 from artetours.resenas_tour where id_turista = $1 order by fecha_creacion desc`,
				[userId],
			).catch(() => ({ rows: [] })),
			query(
				`select id_resena, id_guia, calificacion, comentario, to_char(fecha_creacion, 'YYYY-MM-DD') as fecha_creacion
				 from artetours.resenas_guia where id_turista = $1 order by fecha_creacion desc`,
				[userId],
			).catch(() => ({ rows: [] })),
		]);
		return res.json({ tourReviews: tourRes.rows, guideReviews: guideRes.rows });
	}));

	router.post('/turista/resenas', requireRoles('TURISTA', 'ADMINISTRADOR'), asyncRoute(async (req: AuthRequest, res) => {
		const userId = Number(req.currentUser?.id_usuario);
		const idReserva = Number(req.body?.id_reserva);
		const calTour = Number(req.body?.calificacion_tour ?? req.body?.calificacion);
		const comentarioTour = String(req.body?.comentario_tour ?? req.body?.comentario ?? '').trim();
		const calGuia = req.body?.calificacion_guia != null && req.body?.calificacion_guia !== '' ? Number(req.body.calificacion_guia) : null;
		const comentarioGuia = String(req.body?.comentario_guia ?? '').trim();

		if (!Number.isFinite(idReserva) || idReserva <= 0) {
			return res.status(400).json({ error: 'Selecciona una reserva válida para calificar.' });
		}
		if (!Number.isInteger(calTour) || calTour < 1 || calTour > 5) {
			return res.status(400).json({ error: 'La calificación del tour debe estar entre 1 y 5 estrellas.' });
		}
		if (calGuia !== null && (!Number.isInteger(calGuia) || calGuia < 1 || calGuia > 5)) {
			return res.status(400).json({ error: 'La calificación del guía debe estar entre 1 y 5 estrellas.' });
		}

		const bookingRes = await query<{ id_reserva: number; id_turista: number; estado: string; id_tour: number; id_guia: number | null }>(`
			select r.id_reserva, r.id_turista, r.estado::text as estado, s.id_tour, s.id_guia
			from artetours.reservas r
			join artetours.salidas_tour s on s.id_salida = r.id_salida
			where r.id_reserva = $1
		`, [idReserva]);
		const booking = bookingRes.rows[0];
		if (!booking) return res.status(404).json({ error: 'Reserva no encontrada.' });
		if (!hasRole(req.currentUser?.roles, 'ADMINISTRADOR') && Number(booking.id_turista) !== userId) {
			return res.status(403).json({ error: 'Solo puedes calificar tus propias reservas.' });
		}
		if (String(booking.estado).toUpperCase() === 'CANCELADA') {
			return res.status(400).json({ error: 'No se pueden calificar reservas canceladas.' });
		}

		const existingTourReview = await query<{ id_resena: number }>(
			`select id_resena from artetours.resenas_tour where id_turista = $1 and (id_reserva = $2 or id_tour = $3) limit 1`,
			[booking.id_turista, booking.id_reserva, booking.id_tour],
		);
		let savedTourReview;
		if (existingTourReview.rows[0]) {
			const upd = await query(
				`update artetours.resenas_tour
				 set calificacion = $2, comentario = $3, id_reserva = $4, fecha_creacion = current_timestamp
				 where id_resena = $1
				 returning id_resena, id_tour, id_reserva, calificacion, comentario, to_char(fecha_creacion, 'YYYY-MM-DD') as fecha_creacion`,
				[existingTourReview.rows[0].id_resena, calTour, comentarioTour || null, booking.id_reserva],
			);
			savedTourReview = upd.rows[0];
		} else {
			const ins = await query(
				`insert into artetours.resenas_tour (id_turista, id_tour, id_reserva, calificacion, comentario)
				 values ($1, $2, $3, $4, $5)
				 returning id_resena, id_tour, id_reserva, calificacion, comentario, to_char(fecha_creacion, 'YYYY-MM-DD') as fecha_creacion`,
				[booking.id_turista, booking.id_tour, booking.id_reserva, calTour, comentarioTour || null],
			);
			savedTourReview = ins.rows[0];
		}

		let savedGuideReview = null;
		if (calGuia !== null && booking.id_guia) {
			const gRes = await query(
				`insert into artetours.resenas_guia (id_turista, id_guia, calificacion, comentario)
				 values ($1, $2, $3, $4)
				 on conflict (id_turista, id_guia) do update
				 set calificacion = excluded.calificacion, comentario = excluded.comentario, fecha_creacion = current_timestamp
				 returning id_resena, id_guia, calificacion, comentario, to_char(fecha_creacion, 'YYYY-MM-DD') as fecha_creacion`,
				[booking.id_turista, booking.id_guia, calGuia, comentarioGuia || null],
			);
			savedGuideReview = gRes.rows[0] ?? null;
		}

		await recordAuditLog({
			id_usuario: userId,
			rol_usuario: 'TURISTA',
			accion: 'REGISTRAR_RESENA',
			entidad: 'resenas_tour',
			id_entidad: Number(savedTourReview?.id_resena ?? booking.id_reserva),
			detalle: { id_reserva: booking.id_reserva, id_tour: booking.id_tour, calificacion_tour: calTour, calificacion_guia: calGuia },
		});

		return res.status(201).json({ tourReview: savedTourReview, guideReview: savedGuideReview });
	}));

	// 9C. CENTRO DE NOTIFICACIONES EN VIVO POR ROL (/notificaciones)
	router.get('/notificaciones', asyncRoute(async (req: AuthRequest, res) => {
		const userId = Number(req.currentUser?.id_usuario ?? 0);
		const roles = req.currentUser?.roles ?? [];
		const isAdmin = hasRole(roles, 'ADMINISTRADOR');
		const isGuide = hasRole(roles, 'GUIA');
		const isTourist = hasRole(roles, 'TURISTA');
		const items: Array<{ id: string; tipo: string; titulo: string; mensaje: string; fecha: string; ruta: string; nivel: string }> = [];

		if (isAdmin) {
			const [pendingPay, pendingGuides, recentBookings] = await Promise.all([
				query<{ id_abono: number; monto: number; fecha_abono: string; codigo_reserva: string; cliente: string }>(`
					select a.id_abono, a.monto::float8 as monto, to_char(a.fecha_abono, 'YYYY-MM-DD') as fecha_abono,
						coalesce(r.codigo_reserva, '') as codigo_reserva,
						trim(coalesce(u.nombre, '') || ' ' || coalesce(u.apellido, '')) as cliente
					from artetours.abonos a
					left join artetours.ventas v on v.id_venta = a.id_venta
					left join artetours.reservas r on r.id_reserva = v.id_reserva
					left join artetours.turistas tu on tu.id_turista = r.id_turista
					left join artetours.usuarios u on u.id_usuario = tu.id_turista
					where coalesce(a.estado_aprobacion, 'APROBADO') = 'PENDIENTE'
					order by a.id_abono desc limit 6
				`).catch(() => ({ rows: [] })),
				query<{ id_guia: number; nombre: string }>(`
					select g.id_guia, trim(coalesce(u.nombre, '') || ' ' || coalesce(u.apellido, '')) as nombre
					from artetours.guias g
					join artetours.usuarios u on u.id_usuario = g.id_guia
					where upper(coalesce(g.estado_aprobacion::text, '')) = 'PENDIENTE'
					order by g.id_guia desc limit 4
				`).catch(() => ({ rows: [] })),
				query<{ id_reserva: number; codigo_reserva: string; fecha: string; tour: string; cliente: string }>(`
					select r.id_reserva, r.codigo_reserva, to_char(r.fecha_reserva, 'YYYY-MM-DD') as fecha,
						coalesce(t.nombre, 'Tour') as tour,
						trim(coalesce(u.nombre, '') || ' ' || coalesce(u.apellido, '')) as cliente
					from artetours.reservas r
					left join artetours.salidas_tour s on s.id_salida = r.id_salida
					left join artetours.tours t on t.id_tour = s.id_tour
					left join artetours.turistas tu on tu.id_turista = r.id_turista
					left join artetours.usuarios u on u.id_usuario = tu.id_turista
					where r.estado <> 'CANCELADA'
					order by r.id_reserva desc limit 4
				`).catch(() => ({ rows: [] })),
			]);

			for (const p of pendingPay.rows) {
				items.push({
					id: `admin-abono-${p.id_abono}`,
					tipo: 'PAGO_PENDIENTE',
					titulo: 'Comprobante pendiente de revisión',
					mensaje: `${p.cliente || 'Un turista'} envió $${Number(p.monto || 0).toLocaleString('es-CO')} COP (${p.codigo_reserva || `Abono #${p.id_abono}`}).`,
					fecha: p.fecha_abono || '',
					ruta: '/admin/abonos',
					nivel: 'warning',
				});
			}
			for (const g of pendingGuides.rows) {
				items.push({
					id: `admin-guia-${g.id_guia}`,
					tipo: 'GUIA_PENDIENTE',
					titulo: 'Guía pendiente de aprobación',
					mensaje: `${g.nombre || `Guía #${g.id_guia}`} espera aprobación administrativa.`,
					fecha: 'Pendiente',
					ruta: '/admin/guias',
					nivel: 'info',
				});
			}
			for (const r of recentBookings.rows) {
				items.push({
					id: `admin-res-${r.id_reserva}`,
					tipo: 'NUEVA_RESERVA',
					titulo: `Reserva ${r.codigo_reserva}`,
					mensaje: `${r.cliente || 'Cliente'} reservó ${r.tour}.`,
					fecha: r.fecha || '',
					ruta: '/admin/reservas',
					nivel: 'success',
				});
			}
		} else if (isGuide) {
			const [mySalidas, myRecentRes] = await Promise.all([
				query<{ id_salida: number; estado: string; fecha: string; hora: string; tour: string; cupo: number; disp: number }>(`
					select s.id_salida, s.estado::text as estado,
						to_char(s.fecha_salida, 'YYYY-MM-DD') as fecha,
						coalesce(to_char(s.hora_salida, 'HH24:MI'), '') as hora,
						coalesce(t.nombre, 'Tour') as tour,
						s.cupo_maximo as cupo, s.cupos_disponibles as disp
					from artetours.salidas_tour s
					left join artetours.tours t on t.id_tour = s.id_tour
					where s.id_guia = $1 and s.estado in ('EN_CURSO', 'PROGRAMADA', 'DISPONIBLE', 'COMPLETA')
					order by case when s.estado = 'EN_CURSO' then 0 else 1 end, s.fecha_salida asc
					limit 6
				`, [userId]).catch(() => ({ rows: [] })),
				query<{ id_reserva: number; codigo_reserva: string; fecha: string; cliente: string; tour: string }>(`
					select r.id_reserva, r.codigo_reserva, to_char(r.fecha_reserva, 'YYYY-MM-DD') as fecha,
						trim(coalesce(u.nombre, '') || ' ' || coalesce(u.apellido, '')) as cliente,
						coalesce(t.nombre, 'Tour') as tour
					from artetours.reservas r
					join artetours.salidas_tour s on s.id_salida = r.id_salida
					left join artetours.tours t on t.id_tour = s.id_tour
					left join artetours.turistas tu on tu.id_turista = r.id_turista
					left join artetours.usuarios u on u.id_usuario = tu.id_turista
					where s.id_guia = $1 and r.estado <> 'CANCELADA'
					order by r.id_reserva desc limit 4
				`, [userId]).catch(() => ({ rows: [] })),
			]);

			for (const s of mySalidas.rows) {
				const isLive = s.estado === 'EN_CURSO';
				items.push({
					id: `guia-sal-${s.id_salida}-${s.estado}`,
					tipo: isLive ? 'SALIDA_EN_CURSO' : 'PROXIMA_SALIDA',
					titulo: isLive ? `Salida #${s.id_salida} EN CURSO` : `Salida programada · ${s.fecha}`,
					mensaje: `${s.tour} (${s.hora || 'Hora por confirmar'}) · ${Math.max(0, Number(s.cupo) - Number(s.disp))} inscrito(s).`,
					fecha: s.fecha,
					ruta: '/guia/mis-salidas',
					nivel: isLive ? 'warning' : 'info',
				});
			}
			for (const r of myRecentRes.rows) {
				items.push({
					id: `guia-res-${r.id_reserva}`,
					tipo: 'NUEVO_PARTICIPANTE',
					titulo: `Nuevo pasajero · ${r.codigo_reserva}`,
					mensaje: `${r.cliente || 'Turista'} se unió a ${r.tour}.`,
					fecha: r.fecha,
					ruta: '/guia/participantes',
					nivel: 'success',
				});
			}
		} else if (isTourist) {
			const [myAbonos, myPaidSales, myActiveSalidas] = await Promise.all([
				query<{ id_abono: number; id_venta: number; monto: number; estado_aprobacion: string; motivo_rechazo: string | null; fecha: string; codigo_reserva: string; tour: string; venta_estado: string }>(`
					select a.id_abono, v.id_venta, a.monto::float8 as monto,
						coalesce(a.estado_aprobacion, 'APROBADO') as estado_aprobacion,
						a.motivo_rechazo,
						to_char(coalesce(a.fecha_revision, a.fecha_abono::timestamptz), 'YYYY-MM-DD') as fecha,
						r.codigo_reserva, coalesce(t.nombre, 'Tour') as tour,
						coalesce(v.estado::text, 'PENDIENTE') as venta_estado
					from artetours.abonos a
					join artetours.ventas v on v.id_venta = a.id_venta
					join artetours.reservas r on r.id_reserva = v.id_reserva
					left join artetours.salidas_tour s on s.id_salida = r.id_salida
					left join artetours.tours t on t.id_tour = s.id_tour
					where r.id_turista = $1
					order by a.id_abono desc limit 6
				`, [userId]).catch(() => ({ rows: [] })),
				query<{ id_venta: number; total: number; fecha: string; codigo_reserva: string; tour: string }>(`
					select v.id_venta, v.total::float8 as total,
						to_char(v.fecha_venta, 'YYYY-MM-DD') as fecha,
						r.codigo_reserva, coalesce(t.nombre, 'Tour') as tour
					from artetours.ventas v
					join artetours.reservas r on r.id_reserva = v.id_reserva
					left join artetours.salidas_tour s on s.id_salida = r.id_salida
					left join artetours.tours t on t.id_tour = s.id_tour
					where r.id_turista = $1 and v.estado = 'PAGADA' and r.estado <> 'CANCELADA'
					order by v.id_venta desc limit 5
				`, [userId]).catch(() => ({ rows: [] })),
				query<{ id_reserva: number; codigo_reserva: string; salida_estado: string; fecha: string; tour: string }>(`
					select r.id_reserva, r.codigo_reserva, s.estado::text as salida_estado,
						to_char(s.fecha_salida, 'YYYY-MM-DD') as fecha, coalesce(t.nombre, 'Tour') as tour
					from artetours.reservas r
					join artetours.salidas_tour s on s.id_salida = r.id_salida
					left join artetours.tours t on t.id_tour = s.id_tour
					where r.id_turista = $1 and r.estado <> 'CANCELADA' and s.estado in ('EN_CURSO', 'FINALIZADA')
					order by r.id_reserva desc limit 4
				`, [userId]).catch(() => ({ rows: [] })),
			]);

			const notifiedPaidSales = new Set<number>();
			for (const ps of myPaidSales.rows) {
				notifiedPaidSales.add(Number(ps.id_venta));
				items.push({
					id: `tur-venta-pagada-${ps.id_venta}`,
					tipo: 'PAGO_COMPLETADO',
					titulo: `¡Tu pago está completado! · ${ps.codigo_reserva}`,
					mensaje: `Se confirmó el pago total de $${Number(ps.total || 0).toLocaleString('es-CO')} COP para ${ps.tour}. ¡Ya tienes tu pase QR listo!`,
					fecha: ps.fecha,
					ruta: '/turista/pagos',
					nivel: 'success',
				});
			}
			for (const a of myAbonos.rows) {
				const st = String(a.estado_aprobacion).toUpperCase();
				if (notifiedPaidSales.has(Number(a.id_venta)) && st !== 'RECHAZADO') continue;
				if (st === 'APROBADO') {
					items.push({
						id: `tur-abono-ok-${a.id_abono}`,
						tipo: 'PAGO_APROBADO',
						titulo: `Pago aprobado · ${a.codigo_reserva}`,
						mensaje: `Se aprobó tu pago de $${Number(a.monto || 0).toLocaleString('es-CO')} COP para ${a.tour}.`,
						fecha: a.fecha,
						ruta: '/turista/pagos',
						nivel: 'success',
					});
				} else if (st === 'RECHAZADO') {
					items.push({
						id: `tur-abono-rej-${a.id_abono}`,
						tipo: 'PAGO_RECHAZADO',
						titulo: `Comprobante rechazado · ${a.codigo_reserva}`,
						mensaje: a.motivo_rechazo || `Revisa y vuelve a subir tu comprobante para ${a.tour}.`,
						fecha: a.fecha,
						ruta: '/turista/pagos',
						nivel: 'danger',
					});
				} else {
					items.push({
						id: `tur-abono-pend-${a.id_abono}`,
						tipo: 'PAGO_EN_REVISION',
						titulo: `Comprobante en revisión · ${a.codigo_reserva}`,
						mensaje: `Recibimos tu pago de $${Number(a.monto || 0).toLocaleString('es-CO')} COP para ${a.tour}.`,
						fecha: a.fecha,
						ruta: '/turista/pagos',
						nivel: 'info',
					});
				}
			}
			for (const s of myActiveSalidas.rows) {
				if (s.salida_estado === 'EN_CURSO') {
					items.push({
						id: `tur-live-${s.id_reserva}`,
						tipo: 'TOUR_EN_CURSO',
						titulo: '¡Tu tour está EN CURSO!',
						mensaje: `${s.tour} (${s.codigo_reserva}) ya inició. Ten listo tu pase QR.`,
						fecha: s.fecha,
						ruta: '/turista/mis-reservas',
						nivel: 'warning',
					});
				} else if (s.salida_estado === 'FINALIZADA') {
					items.push({
						id: `tur-rate-${s.id_reserva}`,
						tipo: 'CALIFICAR_TOUR',
						titulo: `Califica tu experiencia · ${s.tour}`,
						mensaje: `Cuéntanos cómo te fue en ${s.tour} y califica a tu guía.`,
						fecha: s.fecha,
						ruta: '/turista/mis-reservas',
						nivel: 'info',
					});
				}
			}
		}

		return res.json(items.slice(0, 12));
	}));

	// 10. REPORTES Y AUDITORÍA (EXCLUSIVO ADMINISTRADOR)
	router.get('/auditoria', requireRoles('ADMINISTRADOR'), requirePermission('auditoria:consultar'), asyncRoute(async (_req, res) => {
		await ensureRbacSchema();
		const logs = await query(`
			select a.id_auditoria, a.id_usuario, u.nombre || ' ' || u.apellido as usuario_nombre, u.correo as usuario_correo,
			       a.rol_usuario, a.accion, a.entidad, a.id_entidad, a.detalle,
			       to_char(a.fecha_evento, 'YYYY-MM-DD HH24:MI:SS') as fecha_evento
			from artetours.auditoria a
			left join artetours.usuarios u on u.id_usuario = a.id_usuario
			order by a.id_auditoria desc
			limit 100
		`);
		return res.json(logs.rows);
	}));

	router.get('/rbac/matrix', asyncRoute(async (_req, res) => res.json(ROLE_PERMISSIONS_MAP)));

	const reports = reportControllers(deps.reports);
	router.get('/reports/kpis', requireRoles('ADMINISTRADOR', 'GUIA', 'TURISTA'), asyncRoute(reports.kpis));
	router.get('/reports/sales', requireRoles('ADMINISTRADOR', 'GUIA', 'TURISTA'), asyncRoute(async (req: AuthRequest, res, next) => {
		if (!hasRole(req.currentUser?.roles, 'ADMINISTRADOR')) return res.json([]);
		return reports.sales(req, res);
	}));
	router.get('/reports/top-tours', requireRoles('ADMINISTRADOR', 'GUIA', 'TURISTA'), asyncRoute(reports.topTours));

	return router;
};