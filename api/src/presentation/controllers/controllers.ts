import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { crud, LoginUser, RegisterUser, Reports } from '../../domain/usecases/usecases.js';
import type { AuthService, BookingRepository, ClientRepository, ReportRepository, TourRepository, UserRepository } from '../../domain/repositories/repositories.js';
import { sendPaginatedOrAll } from '../middlewares/http.js';
const id = (req: Request) => { const value = Number(req.params.id); if (!Number.isInteger(value)) throw Object.assign(new Error('Id inválido'), { status: 400 }); return value; };
export const resourceController = <T extends { [key: string]: unknown }>(repository: { list: () => Promise<T[]>; get: (id: number) => Promise<T>; create: (input: Partial<T>) => Promise<T>; update: (id: number, input: Partial<T>) => Promise<T>; remove: (id: number) => Promise<unknown> }) => { const service = crud(repository); return { list: async (req: Request, res: Response) => sendPaginatedOrAll(req, res, await service.list()), get: async (req: Request, res: Response) => res.json(await service.get(id(req))), create: async (req: Request, res: Response) => res.status(201).json(await service.create(req.body)), update: async (req: Request, res: Response) => res.json(await service.update(id(req), req.body)), remove: async (req: Request, res: Response) => { const result = await service.remove(id(req)); if (result && typeof result === 'object') return res.status(200).json(result); return res.status(200).json({ action: 'deleted', deleted: true }); } }; };
export const authControllers = (auth: AuthService) => ({
	login: async (req: Request, res: Response) => res.json(await auth.login(req.body.email, req.body.password)),
	register: async (req: Request, res: Response) => res.status(201).json(await new RegisterUser(auth).execute(req.body.email, req.body.password, req.body.profile ?? {})),
	me: async (req: Request, res: Response) => {
		const header = req.headers.authorization;
		if (!header?.startsWith('Bearer ')) return res.status(401).json({ error: 'Token requerido' });
		res.json(await auth.verify(header.slice(7)));
	},
	forgotPassword: async (req: Request, res: Response) => {
		const result = await auth.resetPassword?.(req.body.email);
		res.status(200).json(result ?? { message: 'Si el correo existe en ArteTours, recibirás un enlace para restablecer tu contraseña.' });
	},
	validateResetToken: async (req: Request, res: Response) => {
		const token = String(req.query.token ?? '').trim();
		if (!token) return res.status(400).json({ valid: false, error: 'Token de recuperación requerido.' });
		if (!auth.validateResetToken) return res.status(501).json({ error: 'Validación de token no disponible.' });
		return res.json(await auth.validateResetToken(token));
	},
	confirmResetPassword: async (req: Request, res: Response) => {
		if (!auth.confirmResetPassword) return res.status(501).json({ error: 'Restablecimiento no disponible.' });
		return res.json(await auth.confirmResetPassword(req.body.token, req.body.newPassword));
	},
});
export const reportControllers = (repository: ReportRepository) => { const reports = new Reports(repository); return { kpis: async (_req: Request, res: Response) => res.json(await reports.kpis()), sales: async (req: Request, res: Response) => res.json(await reports.sales(req.query.from as string, req.query.to as string)), topTours: async (_req: Request, res: Response) => res.json(await reports.topTours()) }; };
export const asyncRoute = (handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) => handler(req, res, next).catch(next);
export const loginSchema = z.object({ email: z.email(), password: z.string().min(8) });
export const registerSchema = loginSchema.extend({ profile: z.record(z.string(), z.unknown()).optional() });
export const forgotSchema = z.object({ email: z.email() });
export const resetPasswordSchema = z.object({
	token: z.string().trim().min(16, 'Token inválido.'),
	newPassword: z
		.string()
		.min(8, 'La contraseña debe tener al menos 8 caracteres.')
		.regex(/[A-Z]/, 'La contraseña debe incluir al menos una letra mayúscula.')
		.regex(/[a-z]/, 'La contraseña debe incluir al menos una letra minúscula.')
		.regex(/\d/, 'La contraseña debe incluir al menos un número.'),
});