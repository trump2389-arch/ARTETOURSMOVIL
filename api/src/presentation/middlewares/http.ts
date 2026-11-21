import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { GetUserFromToken } from '../../domain/usecases/usecases.js';
import type { AuthService } from '../../domain/repositories/repositories.js';
export type AuthRequest = Request & { currentUser?: { id_usuario: number; roles?: string[] } };
const normalizeRole = (role: string) => {
	const normalized = String(role).normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toUpperCase().replace(/[\s-]+/g, '_');
	if (['ADMIN', 'ADMINISTRATOR', 'ADMINISTRADOR'].includes(normalized)) return 'ADMINISTRADOR';
	if (['GUIDE', 'GUIA'].includes(normalized)) return 'GUIA';
	if (['TOURIST', 'TURISTA'].includes(normalized)) return 'TURISTA';
	return normalized;
};
export const hasRole = (userRoles: string[] | undefined, ...roles: string[]) => {
	const allowedRoles = roles.map(normalizeRole);
	return userRoles?.some((role) => allowedRoles.includes(normalizeRole(role))) ?? false;
};
export const authMiddleware = (auth: AuthService) => async (req: AuthRequest, res: Response, next: NextFunction) => { try { const header = req.headers.authorization; if (!header?.startsWith('Bearer ')) return res.status(401).json({ error: 'Token requerido' }); req.currentUser = await new GetUserFromToken(auth).execute(header.slice(7)); next(); } catch (error) { const status = typeof error === 'object' && error !== null && 'status' in error && typeof error.status === 'number' ? error.status : 500; next(Object.assign(new Error(error instanceof Error ? error.message : 'No autorizado'), { status })); } };
export const requireRoles = (...roles: string[]) => (req: AuthRequest, res: Response, next: NextFunction) => { if (!hasRole(req.currentUser?.roles, ...roles)) return res.status(403).json({ error: 'Rol insuficiente' }); next(); };
export const body = <T extends z.ZodType>(schema: T) => (req: Request, res: Response, next: NextFunction) => { const result = schema.safeParse(req.body); if (!result.success) return res.status(400).json({ error: 'Datos inválidos', details: result.error.flatten() }); req.body = result.data; next(); };
export const errorHandler = (error: Error & { status?: number }, _req: Request, res: Response, _next: NextFunction) => {
	if (/fetch failed|ENOTFOUND|ECONNREFUSED|ETIMEDOUT/i.test(error.message)) {
		return res.status(503).json({ error: 'No se pudo conectar con la base de datos. Verifica DATABASE_URL y las credenciales en api/.env.' });
	}
	return res.status(error.status ?? 500).json({ error: error.message || 'Error interno' });
};