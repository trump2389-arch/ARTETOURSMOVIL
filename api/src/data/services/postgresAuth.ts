import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import type { AuthService } from '../../domain/repositories/repositories.js';
import type { User } from '../../domain/entities/entities.js';
import { hashPassword, verifyPassword } from './passwords.js';
import { postgres, query } from '../datasources/postgres.js';
import { assertAdult } from './age.js';
import { ensureRbacSchema, getPermissionsForRoles, normalizeCanonicalRole, recordAuditLog } from './rbac.js';

type AuthProfile = {
	id_usuario: number;
	nombre: string;
	apellido: string;
	correo: string;
	telefono?: string | null;
	estado: string;
	roles?: string[];
	permisos?: string[];
	estado_aprobacion_guia?: string | null;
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
	await ensureRbacSchema();
	if (useCache) {
		const cached = profileCache.get(id);
		if (cached && cached.expiresAt > Date.now()) {
			return cached.user;
		}
	}
	const result = await query<AuthProfile & { roles: string[]; db_permisos: string[]; foto_url?: string | null; estado_aprobacion_guia?: string | null }>(`
		select u.id_usuario, u.nombre, u.apellido, u.correo, u.telefono, u.estado,
			(select a.valor from artetours.ajustes_sistema a where a.clave = 'avatar_usuario_' || u.id_usuario) as foto_url,
			(select g.estado_aprobacion from artetours.guias g where g.id_guia = u.id_usuario) as estado_aprobacion_guia,
			coalesce(array_agg(distinct r.nombre) filter (where r.nombre is not null and r.activo is not false), '{}') as roles,
			coalesce(array_agg(distinct p.nombre) filter (where p.nombre is not null and r.activo is not false), '{}') as db_permisos
		from artetours.usuarios u
		left join artetours.usuario_roles ur on ur.id_usuario = u.id_usuario
		left join artetours.roles r on r.id_rol = ur.id_rol
		left join artetours.rol_permisos rp on rp.id_rol = r.id_rol
		left join artetours.permisos p on p.id_permiso = rp.id_permiso
		where u.id_usuario = $1
		group by u.id_usuario
	`, [id]);
	const row = result.rows[0];
	const rawRoles = (row?.roles ?? []).map((r) => String(r).trim()).filter(Boolean);
	const canonicalRoles = rawRoles.map(normalizeCanonicalRole);
	const effectiveRoles = canonicalRoles.length ? canonicalRoles : ['TURISTA'];
	const profile = row
		? ({
				...row,
				roles: effectiveRoles as User['roles'],
				permisos: getPermissionsForRoles(effectiveRoles, row.db_permisos ?? []),
		  } as User)
		: null;
	if (profile) {
		profileCache.set(id, { user: profile, expiresAt: Date.now() + PROFILE_CACHE_TTL_MS });
	} else {
		profileCache.delete(id);
	}
	return profile;
}

export class PostgresAuthService implements AuthService {
	async register(email: string, password: string, profile: Record<string, unknown>) {
		await ensureRbacSchema();
		const normalizedEmail = email.trim().toLowerCase();
		const requestedRoleRaw = typeof profile.rol === 'string' && profile.rol ? profile.rol.trim().toUpperCase() : 'TURISTA';
		if (['ADMIN', 'ADMINISTRADOR', 'ADMINISTRATOR'].includes(requestedRoleRaw)) {
			throw Object.assign(new Error('No está permitido registrarse públicamente con el rol de Administrador.'), { status: 403 });
		}
		const roleName = ['GUIA', 'GUIDE'].includes(requestedRoleRaw) ? 'GUIA' : 'TURISTA';

		assertAdult((profile.turista as Record<string, unknown> | undefined)?.fecha_nacimiento, Boolean(profile.turista));
		const existing = await query<{ id_usuario: number }>('select id_usuario from artetours.usuarios where correo = $1', [normalizedEmail]);
		if (existing.rowCount) throw Object.assign(new Error('Ya existe un usuario registrado con ese correo.'), { status: 400 });
		const passwordHash = await hashPassword(password);
		const user = await query<AuthProfile>(`
			insert into artetours.usuarios (nombre, apellido, correo, telefono, estado, password_hash)
			values ($1, $2, $3, $4, 'ACTIVO', $5)
			returning id_usuario, nombre, apellido, correo, telefono, estado
		`, [profile.nombre, profile.apellido, normalizedEmail, profile.telefono ?? null, passwordHash]);
		const createdUser = user.rows[0];
		if (!createdUser) throw new Error('No se pudo crear el usuario.');

		const role = await query<{ id_rol: number }>('select id_rol from artetours.roles where nombre = $1', [roleName]);
		if (!role.rows[0]) throw new Error(`El rol ${roleName} no existe.`);
		await query('insert into artetours.usuario_roles (id_usuario, id_rol) values ($1, $2)', [createdUser.id_usuario, role.rows[0].id_rol]);

		const tourist = profile.turista as Record<string, unknown> | undefined;
		const guide = profile.guia as Record<string, unknown> | undefined;
		if (roleName === 'GUIA') {
			const docType = String(guide?.tipo_documento ?? tourist?.tipo_documento ?? 'CC').trim();
			const docNumber = String(guide?.numero_documento ?? tourist?.numero_documento ?? String(createdUser.id_usuario)).trim();
			const birthDate = (guide?.fecha_nacimiento ?? tourist?.fecha_nacimiento ?? null) as string | null;
			const gender = (guide?.genero ?? tourist?.genero ?? null) as string | null;
			const nationality = (guide?.nacionalidad ?? tourist?.nacionalidad ?? null) as string | null;
			const especialidad = (guide?.especialidad ?? null) as string | null;
			const experienciaAnios = guide?.experiencia_anios != null ? Number(guide.experiencia_anios) : 0;
			const biografia = (guide?.biografia ?? null) as string | null;

			await query(
				`insert into artetours.guias (id_guia, tipo_documento, numero_documento, fecha_nacimiento, genero, nacionalidad, especialidad, experiencia_anios, biografia, disponibilidad, activo, estado_aprobacion)
				 values ($1, $2, $3, $4, $5, $6, $7, $8, $9, false, false, 'PENDIENTE')
				 on conflict (id_guia) do update set estado_aprobacion = 'PENDIENTE', activo = false`,
				[
					createdUser.id_usuario,
					docType,
					docNumber,
					birthDate,
					gender,
					nationality,
					especialidad,
					Number.isFinite(experienciaAnios) ? experienciaAnios : 0,
					biografia,
				],
			);
			await recordAuditLog({
				id_usuario: createdUser.id_usuario,
				rol_usuario: 'GUIA',
				accion: 'REGISTRO_PUBLICO_GUIA_PENDIENTE',
				entidad: 'guias',
				id_entidad: createdUser.id_usuario,
				detalle: { correo: normalizedEmail, estado_aprobacion: 'PENDIENTE', especialidad },
			});
			const pendingProfile = await findProfileById(createdUser.id_usuario);
			return {
				user: pendingProfile,
				pendingApproval: true,
				message: 'Tu solicitud como Guía Turístico ha sido registrada y se encuentra PENDIENTE de aprobación por un Administrador.',
			};
		} else if (tourist && typeof tourist === 'object') {
			await query(
				'insert into artetours.turistas (id_turista, tipo_documento, numero_documento, fecha_nacimiento, genero, nacionalidad) values ($1, $2, $3, $4, $5, $6)',
				[
					createdUser.id_usuario,
					tourist.tipo_documento,
					tourist.numero_documento,
					tourist.fecha_nacimiento ?? null,
					tourist.genero ?? null,
					tourist.nacionalidad ?? null,
				],
			);
			await recordAuditLog({
				id_usuario: createdUser.id_usuario,
				rol_usuario: 'TURISTA',
				accion: 'REGISTRO_PUBLICO_TURISTA',
				entidad: 'turistas',
				id_entidad: createdUser.id_usuario,
				detalle: { correo: normalizedEmail },
			});
		}
		const fullProfile = await findProfileById(createdUser.id_usuario);
		return { user: fullProfile, session: this.createSession(fullProfile as AuthProfile) };
	}

	async login(email: string, password: string) {
		const normalizedEmail = email.trim().toLowerCase();
		const result = await query<AuthProfile & { password_hash: string; es_guia: boolean; es_turista: boolean; estado_aprobacion_guia: string | null; guia_activo: boolean | null }>(
			`select u.id_usuario, u.nombre, u.apellido, u.correo, u.telefono, u.estado, u.password_hash,
				exists (select 1 from artetours.guias g where g.id_guia = u.id_usuario) as es_guia,
				exists (select 1 from artetours.turistas t where t.id_turista = u.id_usuario) as es_turista,
				(select g.estado_aprobacion from artetours.guias g where g.id_guia = u.id_usuario) as estado_aprobacion_guia,
				(select g.activo from artetours.guias g where g.id_guia = u.id_usuario) as guia_activo
			 from artetours.usuarios u
			 where lower(trim(u.correo)) = $1`,
			[normalizedEmail],
		);
		const user = result.rows[0];
		if (!user || !(await verifyPassword(password, user.password_hash))) {
			await recordAuditLog({
				id_usuario: user?.id_usuario ?? null,
				rol_usuario: 'NO_AUTENTICADO',
				accion: 'LOGIN_FALLIDO',
				entidad: 'usuarios',
				id_entidad: user?.id_usuario ?? null,
				detalle: { correo: normalizedEmail },
			});
			throw Object.assign(new Error('Correo o contraseña incorrectos. Verifica que la cuenta haya sido creada previamente.'), { status: 401 });
		}
		if (String(user.estado || 'ACTIVO').toUpperCase() !== 'ACTIVO') {
			throw Object.assign(new Error('Tu cuenta se encuentra inactiva o bloqueada. Contacta al administrador.'), { status: 403 });
		}
		const profile = await findProfileById(user.id_usuario);
		const assignedRoles = (profile?.roles ?? []).map((r) => normalizeCanonicalRole(String(r)));
		const resolvedRoles: string[] = assignedRoles.length
			? assignedRoles
			: user.es_guia
				? ['GUIA']
				: ['TURISTA'];

		if (resolvedRoles.includes('GUIA') && !resolvedRoles.includes('ADMINISTRADOR')) {
			const approval = String(user.estado_aprobacion_guia ?? 'APROBADO').toUpperCase();
			if (approval === 'PENDIENTE') {
				throw Object.assign(
					new Error('Tu perfil de Guía Turístico aún está PENDIENTE de revisión y aprobación por el Administrador.'),
					{ status: 403 },
				);
			}
			if (approval === 'RECHAZADO' || user.guia_activo === false) {
				throw Object.assign(
					new Error('Tu perfil de Guía Turístico se encuentra inactivo o no fue aprobado por la administración.'),
					{ status: 403 },
				);
			}
		}

		await query(`update artetours.usuarios set ultimo_acceso = current_timestamp where id_usuario = $1`, [user.id_usuario]).catch(() => {});

		const finalProfile = {
			...profile,
			roles: resolvedRoles as User['roles'],
			permisos: profile?.permisos?.length ? profile.permisos : getPermissionsForRoles(resolvedRoles),
		} as User;
		profileCache.set(user.id_usuario, { user: finalProfile, expiresAt: Date.now() + PROFILE_CACHE_TTL_MS });
		await recordAuditLog({
			id_usuario: user.id_usuario,
			rol_usuario: resolvedRoles[0] ?? 'TURISTA',
			accion: 'LOGIN_EXITOSO',
			entidad: 'usuarios',
			id_entidad: user.id_usuario,
			detalle: { correo: user.correo, rol_activo: resolvedRoles[0] },
		});
		return { user: finalProfile, session: this.createSession(finalProfile as AuthProfile) };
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
		if (String((profile as AuthProfile).estado || 'ACTIVO').toUpperCase() !== 'ACTIVO') {
			throw Object.assign(new Error('Cuenta desactivada o bloqueada.'), { status: 403 });
		}
		const dbRoles = Array.isArray(profile.roles) && profile.roles.length > 0
			? profile.roles.map((r: unknown) => normalizeCanonicalRole(String(r)))
			: ['TURISTA'];
		if (dbRoles.includes('GUIA') && !dbRoles.includes('ADMINISTRADOR')) {
			const guideState = String((profile as unknown as AuthProfile).estado_aprobacion_guia ?? 'APROBADO').toUpperCase();
			if (guideState === 'PENDIENTE' || guideState === 'RECHAZADO') {
				throw Object.assign(new Error('Tu perfil de guía no cuenta con aprobación activa.'), { status: 403 });
			}
		}
		return {
			...profile,
			roles: dbRoles as User['roles'],
			permisos: profile.permisos?.length ? profile.permisos : getPermissionsForRoles(dbRoles),
		};
	}

	private hashResetToken(rawToken: string) {
		return crypto.createHash('sha256').update(rawToken).digest('hex');
	}

	async resetPassword(email: string) {
		const normalizedEmail = email.trim().toLowerCase();
		const userRes = await query<{ id_usuario: number; correo: string; estado: string }>(
			`select id_usuario, correo, estado from artetours.usuarios where lower(trim(correo)) = $1 limit 1`,
			[normalizedEmail],
		);
		const user = userRes.rows[0];
		const genericMessage = 'Si el correo está registrado y activo en ArteTours, hemos generado un enlace de recuperación válido por 30 minutos.';

		if (!user || String(user.estado || 'ACTIVO').toUpperCase() !== 'ACTIVO') {
			return { message: genericMessage, expiresInMinutes: 30 };
		}

		const rawToken = crypto.randomBytes(32).toString('hex');
		const tokenHash = this.hashResetToken(rawToken);
		const expiresInMinutes = 30;
		const expiresAt = new Date(Date.now() + expiresInMinutes * 60_000);

		const client = await postgres.connect();
		try {
			await client.query('begin');
			await client.query(
				`update artetours.password_reset_tokens
				 set usado = true, usado_en = now()
				 where id_usuario = $1 and usado = false`,
				[user.id_usuario],
			);
			await client.query(
				`insert into artetours.password_reset_tokens (id_usuario, token_hash, expira_en)
				 values ($1, $2, $3)`,
				[user.id_usuario, tokenHash, expiresAt.toISOString()],
			);
			await client.query('commit');
		} catch (error) {
			await client.query('rollback');
			throw error;
		} finally {
			client.release();
		}

		const resetPath = `/reset-password?token=${rawToken}`;
		console.info(`[ArteTours Auth] Enlace de recuperación para ${user.correo} (expira en ${expiresInMinutes} min): ${resetPath}`);

		await recordAuditLog({
			id_usuario: user.id_usuario,
			rol_usuario: 'RECUPERACION',
			accion: 'SOLICITUD_RECUPERAR_CONTRASENA',
			entidad: 'usuarios',
			id_entidad: user.id_usuario,
			detalle: { correo: user.correo, expira_en: expiresAt.toISOString() },
		});

		const isProduction = process.env.NODE_ENV === 'production';
		return {
			message: genericMessage,
			expiresInMinutes,
			...(isProduction ? {} : { resetPath }),
		};
	}

	async validateResetToken(rawToken: string) {
		const tokenHash = this.hashResetToken(rawToken.trim());
		const res = await query<{ id_token: number; correo: string; expira_en: string; usado: boolean; expired: boolean }>(
			`select t.id_token, u.correo, t.expira_en, t.usado, (t.expira_en <= now()) as expired
			 from artetours.password_reset_tokens t
			 join artetours.usuarios u on u.id_usuario = t.id_usuario
			 where t.token_hash = $1
			 limit 1`,
			[tokenHash],
		);
		const row = res.rows[0];
		if (!row) {
			return { valid: false, message: 'El enlace de recuperación no es válido.' };
		}
		if (row.usado) {
			return { valid: false, message: 'Este enlace de recuperación ya fue utilizado. Solicita uno nuevo.' };
		}
		if (row.expired) {
			return { valid: false, message: 'El enlace de recuperación ha expirado. Solicita uno nuevo.' };
		}
		return { valid: true, correo: row.correo, expira_en: row.expira_en, message: 'Token válido.' };
	}

	async confirmResetPassword(rawToken: string, newPassword: string) {
		const tokenHash = this.hashResetToken(rawToken.trim());
		const client = await postgres.connect();
		try {
			await client.query('begin');
			const res = await client.query<{ id_token: number; id_usuario: number; correo: string; usado: boolean; expired: boolean }>(
				`select t.id_token, t.id_usuario, u.correo, t.usado, (t.expira_en <= now()) as expired
				 from artetours.password_reset_tokens t
				 join artetours.usuarios u on u.id_usuario = t.id_usuario
				 where t.token_hash = $1
				 for update`,
				[tokenHash],
			);
			const row = res.rows[0];
			if (!row) {
				throw Object.assign(new Error('El enlace de recuperación no es válido.'), { status: 400 });
			}
			if (row.usado) {
				throw Object.assign(new Error('Este enlace de recuperación ya fue utilizado. Solicita uno nuevo.'), { status: 400 });
			}
			if (row.expired) {
				throw Object.assign(new Error('El enlace de recuperación ha expirado. Solicita uno nuevo.'), { status: 400 });
			}

			const passwordHash = await hashPassword(newPassword);
			await client.query(
				`update artetours.usuarios set password_hash = $1 where id_usuario = $2`,
				[passwordHash, row.id_usuario],
			);
			await client.query(
				`update artetours.password_reset_tokens set usado = true, usado_en = now() where id_usuario = $1 and usado = false`,
				[row.id_usuario],
			);
			await client.query('commit');
			invalidateAuthProfileCache(row.id_usuario);

			await recordAuditLog({
				id_usuario: row.id_usuario,
				rol_usuario: 'RECUPERACION',
				accion: 'CONTRASENA_RESTABLECIDA',
				entidad: 'usuarios',
				id_entidad: row.id_usuario,
				detalle: { correo: row.correo },
			});

			return { message: 'Tu contraseña ha sido restablecida correctamente. Ya puedes iniciar sesión.' };
		} catch (error) {
			await client.query('rollback');
			throw error;
		} finally {
			client.release();
		}
	}

	private createSession(user: AuthProfile) {
		const accessToken = jwt.sign({ sub: String(user.id_usuario), email: user.correo, roles: user.roles ?? [] }, tokenSecret(), { expiresIn: '8h' });
		return { access_token: accessToken, refresh_token: accessToken, token_type: 'bearer' };
	}
}