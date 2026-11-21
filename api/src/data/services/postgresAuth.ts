import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import type { AuthService } from '../../domain/repositories/repositories.js';
import type { User } from '../../domain/entities/entities.js';
import { hashPassword, verifyPassword } from './passwords.js';
import { query } from '../datasources/postgres.js';
import { assertAdult } from './age.js';

type AuthProfile = {
	id_usuario: number;
	nombre: string;
	apellido: string;
	correo: string;
	telefono?: string | null;
	estado: string;
	roles?: string[];
};

const tokenSecret = () => {
	if (!env.JWT_SECRET) throw new Error('JWT_SECRET no está configurado.');
	return env.JWT_SECRET;
};

const profileCache = new Map<number, { user: User; expiresAt: number }>();
const PROFILE_CACHE_TTL_MS = 60_000;

export function invalidateAuthProfileCache(userId?: number) {
	if (userId !== undefined) {
		profileCache.delete(userId);
	} else {
		profileCache.clear();
	}
}

async function findProfileById(id: number, useCache = false): Promise<User | null> {
	if (useCache) {
		const cached = profileCache.get(id);
		if (cached && cached.expiresAt > Date.now()) {
			return cached.user;
		}
	}
	const result = await query<AuthProfile & { roles: string[]; foto_url?: string | null }>(`
		select u.id_usuario, u.nombre, u.apellido, u.correo, u.telefono, u.estado,
			(select a.valor from artetours.ajustes_sistema a where a.clave = 'avatar_usuario_' || u.id_usuario) as foto_url,
			coalesce(array_agg(r.nombre) filter (where r.nombre is not null), '{}') as roles
		from artetours.usuarios u
		left join artetours.usuario_roles ur on ur.id_usuario = u.id_usuario
		left join artetours.roles r on r.id_rol = ur.id_rol
		where u.id_usuario = $1
		group by u.id_usuario
	`, [id]);
	const profile = result.rows[0] ? { ...result.rows[0], roles: result.rows[0].roles as User['roles'] } : null;
	if (profile) {
		profileCache.set(id, { user: profile, expiresAt: Date.now() + PROFILE_CACHE_TTL_MS });
	} else {
		profileCache.delete(id);
	}
	return profile;
}

export class PostgresAuthService implements AuthService {
	async register(email: string, password: string, profile: Record<string, unknown>) {
		const normalizedEmail = email.trim().toLowerCase();
		assertAdult((profile.turista as Record<string, unknown> | undefined)?.fecha_nacimiento, Boolean(profile.turista));
		const existing = await query<{ id_usuario: number }>('select id_usuario from artetours.usuarios where correo = $1', [normalizedEmail]);
		if (existing.rowCount) throw new Error('Ya existe un usuario registrado con ese correo.');
		const passwordHash = await hashPassword(password);
		const user = await query<AuthProfile>(`
			insert into artetours.usuarios (nombre, apellido, correo, telefono, estado, password_hash)
			values ($1, $2, $3, $4, $5, $6)
			returning id_usuario, nombre, apellido, correo, telefono, estado
		`, [profile.nombre, profile.apellido, normalizedEmail, profile.telefono ?? null, profile.estado ?? 'ACTIVO', passwordHash]);
		const createdUser = user.rows[0];
		if (!createdUser) throw new Error('No se pudo crear el usuario.');
		const roleName = typeof profile.rol === 'string' && profile.rol ? profile.rol : 'TURISTA';
		const role = await query<{ id_rol: number }>('select id_rol from artetours.roles where nombre = $1', [roleName]);
		if (!role.rows[0]) throw new Error(`El rol ${roleName} no existe.`);
		await query('insert into artetours.usuario_roles (id_usuario, id_rol) values ($1, $2)', [createdUser.id_usuario, role.rows[0].id_rol]);
		const tourist = profile.turista;
		if (tourist && typeof tourist === 'object') {
			await query('insert into artetours.turistas (id_turista, tipo_documento, numero_documento, fecha_nacimiento, genero, nacionalidad) values ($1, $2, $3, $4, $5, $6)', [createdUser.id_usuario, (tourist as Record<string, unknown>).tipo_documento, (tourist as Record<string, unknown>).numero_documento, (tourist as Record<string, unknown>).fecha_nacimiento ?? null, (tourist as Record<string, unknown>).genero ?? null, (tourist as Record<string, unknown>).nacionalidad ?? null]);
		}
		const fullProfile = await findProfileById(createdUser.id_usuario);
		return { user: fullProfile, session: this.createSession(fullProfile as AuthProfile) };
	}

	async login(email: string, password: string) {
		const result = await query<AuthProfile & { password_hash: string }>('select id_usuario, nombre, apellido, correo, telefono, estado, password_hash from artetours.usuarios where correo = $1', [email.trim().toLowerCase()]);
		const user = result.rows[0];
		if (!user || !(await verifyPassword(password, user.password_hash))) throw new Error('Correo o contraseña incorrectos.');
		const profile = await findProfileById(user.id_usuario);
		return { user: profile, session: this.createSession(profile as AuthProfile) };
	}

	async quickLoginByRole(roleName: string) {
		const normalized = roleName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toUpperCase();
		const targetRole = ['ADMIN', 'ADMINISTRADOR', 'ADMINISTRATOR'].includes(normalized)
			? 'ADMINISTRADOR'
			: ['GUIA', 'GUIDE'].includes(normalized)
				? 'GUIA'
				: 'TURISTA';

		const existing = await query<{ id_usuario: number }>(`
			select u.id_usuario
			from artetours.usuarios u
			join artetours.usuario_roles ur on ur.id_usuario = u.id_usuario
			join artetours.roles r on r.id_rol = ur.id_rol
			where upper(translate(trim(r.nombre), 'áéíóúÁÉÍÓÚüÜ', 'aeiouAEIOUuU')) = $1
			  and u.estado = 'ACTIVO'
			order by u.id_usuario asc
			limit 1
		`, [targetRole]);

		let userId = existing.rows[0]?.id_usuario;

		if (!userId) {
			let roleRow = await query<{ id_rol: number }>(`
				select id_rol from artetours.roles
				where upper(translate(trim(nombre), 'áéíóúÁÉÍÓÚüÜ', 'aeiouAEIOUuU')) = $1
				limit 1
			`, [targetRole]);
			if (!roleRow.rows[0]) {
				roleRow = await query<{ id_rol: number }>(
					`insert into artetours.roles (nombre, descripcion) values ($1, $2) returning id_rol`,
					[targetRole, `Rol ${targetRole}`],
				);
			}
			const roleId = roleRow.rows[0]!.id_rol;
			const defaultsByRole: Record<string, { nombre: string; apellido: string; correo: string }> = {
				ADMINISTRADOR: { nombre: 'Carlos', apellido: 'Administrador', correo: 'admin@artetours.com' },
				GUIA: { nombre: 'Juan', apellido: 'Pérez Guía', correo: 'guia.demo@artetours.com' },
				TURISTA: { nombre: 'María', apellido: 'Gómez Turista', correo: 'turista.demo@artetours.com' },
			};
			const def = defaultsByRole[targetRole] ?? defaultsByRole.TURISTA!;
			const passHash = await hashPassword('ArteTours2026*');
			const createdUser = await query<{ id_usuario: number }>(
				`insert into artetours.usuarios (nombre, apellido, correo, telefono, estado, password_hash)
				 values ($1, $2, $3, '3001234567', 'ACTIVO', $4)
				 on conflict (correo) do update set estado = 'ACTIVO'
				 returning id_usuario`,
				[def.nombre, def.apellido, def.correo, passHash],
			);
			userId = createdUser.rows[0]!.id_usuario;
			await query(
				`insert into artetours.usuario_roles (id_usuario, id_rol) values ($1, $2) on conflict do nothing`,
				[userId, roleId],
			);
		}

		invalidateAuthProfileCache(userId);
		const profile = await findProfileById(userId);
		if (!profile) throw new Error(`No se pudo cargar el perfil para el rol ${targetRole}`);
		const profileWithForcedRole = {
			...profile,
			roles: [targetRole] as User['roles'],
		};
		profileCache.set(userId, { user: profileWithForcedRole, expiresAt: Date.now() + PROFILE_CACHE_TTL_MS });
		return { user: profileWithForcedRole, session: this.createSession(profileWithForcedRole as AuthProfile) };
	}

	async verify(token: string) {
		let payload: jwt.JwtPayload;
		try {
			const verified = jwt.verify(token, tokenSecret());
			if (typeof verified === 'string') throw new Error('Token inválido');
			payload = verified;
		} catch {
			throw Object.assign(new Error('Token inválido'), { status: 401 });
		}

		const userId = Number(payload.sub);
		if (!Number.isSafeInteger(userId) || userId <= 0) {
			throw Object.assign(new Error('Token inválido'), { status: 401 });
		}
		const profile = await findProfileById(userId, true);
		if (!profile) throw Object.assign(new Error('Token inválido'), { status: 401 });
		return profile;
	}

	async resetPassword(_email: string) {
		throw Object.assign(new Error('La recuperación de contraseña requiere configurar un proveedor de correo.'), { status: 501 });
	}

	private createSession(user: AuthProfile) {
		const accessToken = jwt.sign({ sub: String(user.id_usuario), email: user.correo, roles: user.roles ?? [] }, tokenSecret(), { expiresIn: '8h' });
		return { access_token: accessToken, refresh_token: accessToken, token_type: 'bearer' };
	}
}