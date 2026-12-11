import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { GetUserFromToken } from '../../domain/usecases/usecases.js';
import type { AuthService } from '../../domain/repositories/repositories.js';
import { hasPermission, recordAuditLog } from '../../data/services/rbac.js';

export type AuthRequest = Request & { currentUser?: { id_usuario: number; roles?: string[]; permisos?: string[]; estado?: string } };
const normalizeRole = (role: string) => {
	const normalized = String(role).normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toUpperCase().replace(/[\s-]+/g, '_');
	if (['ADMIN', 'ADMINISTRATOR', 'ADMINISTRADOR'].includes(normalized)) return 'ADMINISTRADOR';
	if (['GUIDE', 'GUIA', 'GUIA_TURISTICO'].includes(normalized)) return 'GUIA';
	if (['TOURIST', 'TURISTA', 'CLIENTE'].includes(normalized)) return 'TURISTA';
	return normalized;
};
export const hasRole = (userRoles: string[] | undefined, ...roles: string[]) => {
	const allowedRoles = roles.map(normalizeRole);
	return userRoles?.some((role) => allowedRoles.includes(normalizeRole(role))) ?? false;
};
export const authMiddleware = (auth: AuthService) => async (req: AuthRequest, res: Response, next: NextFunction) => {
	try {
		const header = req.headers.authorization;
		if (!header?.startsWith('Bearer ')) return res.status(401).json({ error: 'Token requerido' });
		req.currentUser = await new GetUserFromToken(auth).execute(header.slice(7));
		next();
	} catch (error) {
		const status = typeof error === 'object' && error !== null && 'status' in error && typeof error.status === 'number' ? error.status : 401;
		next(Object.assign(new Error(error instanceof Error ? error.message : 'No autorizado'), { status }));
	}
};
export const requireRoles = (...roles: string[]) => (req: AuthRequest, res: Response, next: NextFunction) => {
	if (!req.currentUser) return res.status(401).json({ error: 'No autenticado' });
	if (!hasRole(req.currentUser.roles, ...roles)) {
		void recordAuditLog({
			id_usuario: req.currentUser.id_usuario,
			rol_usuario: req.currentUser.roles?.[0] ?? 'DESCONOCIDO',
			accion: 'ACCESO_DENEGADO_ROL',
			entidad: req.baseUrl + req.path,
			detalle: { metodo: req.method, roles_requeridos: roles, roles_usuario: req.currentUser.roles },
		});
		return res.status(403).json({ error: 'Acceso denegado: tu rol no tiene permisos para realizar esta acción.' });
	}
	next();
};
export const requirePermission = (permission: string) => (req: AuthRequest, res: Response, next: NextFunction) => {
	if (!req.currentUser) return res.status(401).json({ error: 'No autenticado' });
	if (!hasPermission(req.currentUser.roles, permission, req.currentUser.permisos)) {
		void recordAuditLog({
			id_usuario: req.currentUser.id_usuario,
			rol_usuario: req.currentUser.roles?.[0] ?? 'DESCONOCIDO',
			accion: 'ACCESO_DENEGADO_PERMISO',
			entidad: req.baseUrl + req.path,
			detalle: { metodo: req.method, permiso_requerido: permission, roles_usuario: req.currentUser.roles },
		});
		return res.status(403).json({ error: `Acceso denegado: tu rol no cuenta con el permiso '${permission}'.` });
	}
	next();
};
export const body = <T extends z.ZodType>(schema: T) => (req: Request, res: Response, next: NextFunction) => { const result = schema.safeParse(req.body); if (!result.success) return res.status(400).json({ error: 'Datos inválidos', details: result.error.flatten() }); req.body = result.data; next(); };
export const errorHandler = (error: Error & { status?: number; code?: string }, _req: Request, res: Response, _next: NextFunction) => {
	if (/fetch failed|ENOTFOUND|ECONNREFUSED|ETIMEDOUT/i.test(error.message)) {
		return res.status(503).json({ error: 'No se pudo conectar con la base de datos. Verifica DATABASE_URL y las credenciales en api/.env.' });
	}
	if (error.code === '23503') {
		return res.status(409).json({ error: 'No se puede eliminar este registro porque está asociado a otros procesos del sistema. Desactívalo en su lugar.' });
	}
	return res.status(error.status ?? 500).json({ error: error.message || 'Error interno' });
};

export function sendPaginatedOrAll<T>(req: Request, res: Response, items: T[]) {
	const hasPageParam = req.query.page !== undefined || req.query.limit !== undefined;
	if (!hasPageParam) {
		return res.json(items);
	}
	const rawLimit = Number(req.query.limit ?? 10);
	const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(100, Math.floor(rawLimit))) : 10;
	const totalItems = items.length;
	const totalPages = Math.max(1, Math.ceil(totalItems / limit));
	const rawPage = Number(req.query.page ?? 1);
	const page = Number.isFinite(rawPage) ? Math.max(1, Math.min(totalPages, Math.floor(rawPage))) : 1;
	const startIndex = (page - 1) * limit;
	const paginatedItems = items.slice(startIndex, startIndex + limit);

	res.setHeader('X-Total-Count', String(totalItems));
	res.setHeader('X-Page', String(page));
	res.setHeader('X-Limit', String(limit));
	res.setHeader('X-Total-Pages', String(totalPages));
	return res.json({
		items: paginatedItems,
		pagination: {
			page,
			limit,
			totalItems,
			totalPages,
		},
	});
}