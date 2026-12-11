import crypto from 'node:crypto';
import type { QueryResultRow } from 'pg';
import type { AuthService, BookingRepository, ClientRepository, CrudRepository, GuideRepository, PaymentRepository, ReportRepository, RoleRepository, SaleRepository, TourCategoryRepository, TourDepartureRepository, TourRepository, UserRepository } from '../../domain/repositories/repositories.js';
import type { Booking, Client, Tour, User } from '../../domain/entities/entities.js';
import { postgres, query } from '../datasources/postgres.js';
import { hashPassword } from '../services/passwords.js';
import { assertAdult } from '../services/age.js';
import { invalidateAuthProfileCache } from '../services/postgresAuth.js';
import { ensureRbacSchema, getPrincipalAdmin, SYSTEM_PERMISSIONS_CATALOG, verifyPrincipalAdminAuthorization } from '../services/rbac.js';

const tableName = (table: string) => `artetours.${table}`;
const identifier = (value: string) => {
	if (!/^[a-z_][a-z0-9_]*$/i.test(value)) throw new Error('Identificador SQL inválido.');
	return `"${value}"`;
};
const inputValues = (input: Record<string, unknown>) => {
	const entries = Object.entries(input).filter(([key]) => /^[a-z_][a-z0-9_]*$/i.test(key));
	return { columns: entries.map(([key]) => identifier(key)).join(', '), placeholders: entries.map((_, index) => `$${index + 1}`).join(', '), values: entries.map(([, value]) => value === '' ? null : value) };
};
const rowOrFail = <T>(rows: T[]) => {
	if (!rows[0]) throw new Error('Registro no encontrado');
	return rows[0];
};

const tableColumnsCache = new Map<string, { allowed: Set<string>; identityAlways: Set<string> }>();

export class TableRepository<T extends QueryResultRow> implements CrudRepository<T> {
	constructor(protected table: string, protected key: string) {}
	private async databaseInput(input: Record<string, unknown>, { forUpdate = false } = {}) {
		let meta = tableColumnsCache.get(this.table);
		if (!meta) {
			const columns = await query<{ column_name: string; identity_generation: string | null }>(
				'select column_name, identity_generation from information_schema.columns where table_schema = $1 and table_name = $2',
				['artetours', this.table],
			);
			meta = {
				allowed: new Set(columns.rows.map((row) => row.column_name)),
				identityAlways: new Set(
					columns.rows
						.filter((row) => String(row.identity_generation ?? '').toUpperCase() === 'ALWAYS')
						.map((row) => row.column_name),
				),
			};
			tableColumnsCache.set(this.table, meta);
		}
		return Object.fromEntries(
			Object.entries(input).filter(([col, value]) => {
				if (value === undefined) return false;
				if (!meta!.allowed.has(col)) return false;
				if (meta!.identityAlways.has(col)) return false;
				if (forUpdate && col === this.key) return false;
				return true;
			}),
		);
	}
	async list() { const result = await query<T>(`select * from ${tableName(this.table)} order by ${identifier(this.key)} desc`); return result.rows; }
	async get(id: number) { return rowOrFail((await query<T>(`select * from ${tableName(this.table)} where ${identifier(this.key)} = $1`, [id])).rows); }
	async create(input: Partial<T>) { const filteredInput = await this.databaseInput(input as Record<string, unknown>); const values = inputValues(filteredInput); if (!values.columns) throw new Error(`No hay campos válidos para crear un registro en ${this.table}.`); return rowOrFail((await query<T>(`insert into ${tableName(this.table)} (${values.columns}) values (${values.placeholders}) returning *`, values.values)).rows); }
	async update(id: number, input: Partial<T>) { const filteredInput = await this.databaseInput(input as Record<string, unknown>, { forUpdate: true }); const entries = Object.entries(filteredInput); if (!entries.length) return this.get(id); const values = entries.map(([, value]) => value === '' ? null : value); const assignments = entries.map(([key], index) => `${identifier(key)} = $${index + 1}`).join(', '); return rowOrFail((await query<T>(`update ${tableName(this.table)} set ${assignments} where ${identifier(this.key)} = $${entries.length + 1} returning *`, [...values, id])).rows); }
	async remove(id: number): Promise<unknown> { const result = await query(`delete from ${tableName(this.table)} where ${identifier(this.key)} = $1`, [id]); if (!result.rowCount) throw new Error('Registro no encontrado'); return { action: 'deleted', message: 'Registro eliminado exitosamente.' }; }
}

const roleProfile = async (id: number): Promise<User | null> => {
	const result = await query<User & { roles: string[]; rol_ids: number[] }>(`
		select u.*,
			to_char(u.fecha_creacion, 'YYYY-MM-DD') as fecha_creacion,
			coalesce(to_char(u.ultimo_acceso, 'YYYY-MM-DD HH24:MI'), '') as ultimo_acceso,
			coalesce(array_agg(r.nombre order by r.id_rol) filter (where r.nombre is not null), '{}') as roles,
			coalesce(array_agg(r.id_rol order by r.id_rol) filter (where r.id_rol is not null), '{}') as rol_ids
		from ${tableName('usuarios')} u
		left join ${tableName('usuario_roles')} ur on ur.id_usuario = u.id_usuario
		left join ${tableName('roles')} r on r.id_rol = ur.id_rol
		where u.id_usuario = $1
		group by u.id_usuario
	`, [id]);
	return result.rows[0] ?? null;
};

const deleteTouristBookingsAndSalesTx = async (client: { query: (sql: string, values?: unknown[]) => Promise<unknown> }, touristId: number) => {
	// Cancel active bookings first (setting fecha_cancelacion to satisfy chk_reservas_cancelacion) so the DB trigger restores cupos_disponibles on salidas_tour
	await client.query(
		`update ${tableName('reservas')}
		 set estado = 'CANCELADA',
		     fecha_cancelacion = coalesce(fecha_cancelacion, current_timestamp),
		     motivo_cancelacion = coalesce(motivo_cancelacion, 'Eliminación de cliente/usuario')
		 where id_turista = $1 and estado <> 'CANCELADA'`,
		[touristId],
	);
	await client.query(
		`delete from ${tableName('abonos')}
		 where id_venta in (
			select v.id_venta from ${tableName('ventas')} v
			join ${tableName('reservas')} r on r.id_reserva = v.id_reserva
			where r.id_turista = $1
		 )`,
		[touristId],
	);
	await client.query(
		`delete from ${tableName('facturas')}
		 where id_venta in (
			select v.id_venta from ${tableName('ventas')} v
			join ${tableName('reservas')} r on r.id_reserva = v.id_reserva
			where r.id_turista = $1
		 )`,
		[touristId],
	).catch(() => {});
	await client.query(
		`delete from ${tableName('ventas')}
		 where id_reserva in (select id_reserva from ${tableName('reservas')} where id_turista = $1)`,
		[touristId],
	);
	await client.query(
		`delete from ${tableName('reserva_participantes')}
		 where id_reserva in (select id_reserva from ${tableName('reservas')} where id_turista = $1)`,
		[touristId],
	);
	await client.query(`delete from ${tableName('reservas')} where id_turista = $1`, [touristId]);
};

export class UsersRepository extends TableRepository<User> implements UserRepository {
	constructor() { super('usuarios', 'id_usuario'); }
	private async involvesAdminRole(roleIds: unknown[]): Promise<boolean> {
		const numericIds = roleIds.map((r) => Number(r)).filter((n) => Number.isFinite(n) && n > 0);
		if (!numericIds.length) return false;
		const res = await query<{ is_admin: boolean }>(
			`select exists (
				select 1 from ${tableName('roles')}
				where id_rol = any($1::int[]) and upper(trim(nombre)) in ('ADMINISTRADOR', 'ADMIN')
			) as is_admin`,
			[numericIds],
		);
		return Boolean(res.rows[0]?.is_admin);
	}
	private async resolveSingleRoleId(input: Record<string, unknown>, required: boolean): Promise<number | null> {
		const rawArray = input.rol_ids ?? input.role_ids;
		const rawSingle = input.rol_id ?? input.rolId;
		const hasRolePayload = rawArray !== undefined || rawSingle !== undefined;
		if (!hasRolePayload) {
			if (required) {
				throw Object.assign(new Error('Debes asignar exactamente un rol al usuario.'), { status: 400 });
			}
			return null;
		}

		const collected: number[] = [];
		if (Array.isArray(rawArray)) {
			for (const item of rawArray) {
				const num = Number(item);
				if (Number.isSafeInteger(num) && num > 0) collected.push(num);
			}
		}
		if (rawSingle !== undefined && rawSingle !== null && rawSingle !== '') {
			const num = Number(rawSingle);
			if (Number.isSafeInteger(num) && num > 0) collected.push(num);
		}

		const uniqueIds = Array.from(new Set(collected));
		if (uniqueIds.length > 1) {
			throw Object.assign(new Error('Un usuario solo puede tener un único rol asignado a la vez.'), { status: 400 });
		}
		if (uniqueIds.length === 0) {
			throw Object.assign(new Error('Debes asignar exactamente un rol válido al usuario.'), { status: 400 });
		}

		const singleRoleId = uniqueIds[0]!;
		const roleCheck = await query<{ id_rol: number; activo: boolean }>(
			`select id_rol, coalesce(activo, true) as activo from ${tableName('roles')} where id_rol = $1`,
			[singleRoleId],
		);
		if (!roleCheck.rows[0]) {
			throw Object.assign(new Error('El rol seleccionado no existe.'), { status: 400 });
		}
		if (roleCheck.rows[0].activo === false) {
			throw Object.assign(new Error('No se puede asignar un rol inactivo.'), { status: 400 });
		}
		return singleRoleId;
	}
	async list() {
		const principal = await getPrincipalAdmin();
		const principalId = principal?.id_usuario ?? null;
		const result = await query<User & { roles: string[]; rol_ids: number[]; tiene_asociaciones: boolean }>(`
			select u.*,
				to_char(u.fecha_creacion, 'YYYY-MM-DD') as fecha_creacion,
				coalesce(to_char(u.ultimo_acceso, 'YYYY-MM-DD HH24:MI'), '') as ultimo_acceso,
				coalesce(array_agg(r.nombre order by r.id_rol) filter (where r.nombre is not null), '{}') as roles,
				coalesce(array_agg(r.id_rol order by r.id_rol) filter (where r.id_rol is not null), '{}') as rol_ids,
				(
					exists (select 1 from ${tableName('reservas')} re where re.id_turista = u.id_usuario)
					or exists (select 1 from ${tableName('salidas_tour')} st where st.id_guia = u.id_usuario)
					or exists (select 1 from ${tableName('resenas_guia')} rg where rg.id_guia = u.id_usuario or rg.id_turista = u.id_usuario)
					or exists (select 1 from ${tableName('resenas_tour')} rt where rt.id_turista = u.id_usuario)
					or exists (select 1 from ${tableName('salida_novedades')} sn where sn.id_guia = u.id_usuario)
				) as tiene_asociaciones
			from ${tableName('usuarios')} u
			left join ${tableName('usuario_roles')} ur on ur.id_usuario = u.id_usuario
			left join ${tableName('roles')} r on r.id_rol = ur.id_rol
			group by u.id_usuario
			order by u.id_usuario asc
		`);
		return result.rows.map((row) => {
			const isPrincipal = principalId !== null && Number(row.id_usuario) === Number(principalId);
			return {
				...row,
				es_admin_principal: isPrincipal,
				puede_eliminar: !isPrincipal && !row.tiene_asociaciones,
			};
		}) as unknown as User[];
	}
	async findByEmail(email: string) { const result = await query<User>('select * from ' + tableName('usuarios') + ' where correo = $1', [email.trim().toLowerCase()]); return result.rows[0] ? roleProfile(result.rows[0].id_usuario) : null; }
	async create(input: any) {
		const email = String(input.correo ?? '').trim().toLowerCase();
		if (await this.findByEmail(email)) throw Object.assign(new Error('Ya existe un usuario registrado con ese correo.'), { status: 409 });
		const singleRoleId = await this.resolveSingleRoleId(input, true);
		const roleIds = singleRoleId ? [singleRoleId] : [];
		if (await this.involvesAdminRole(roleIds)) {
			await verifyPrincipalAdminAuthorization(input.principalAdminPassword ?? input.adminAuthorizationPassword);
		}
		const rawPass = typeof input.password === 'string' && input.password.trim().length > 0
			? input.password.trim()
			: (crypto.randomBytes(24).toString('hex') || 'temporary');
		const passwordHash = await hashPassword(rawPass);
		const user = await super.create({ ...input, correo: email, password_hash: passwordHash });
		try {
			await query(
				`insert into ${tableName('usuario_roles')} (id_usuario, id_rol) values ($1, $2)`,
				[user.id_usuario, singleRoleId],
			);
		} catch (error) {
			await query(`delete from ${tableName('usuario_roles')} where id_usuario = $1`, [user.id_usuario]);
			await query(`delete from ${tableName('usuarios')} where id_usuario = $1`, [user.id_usuario]);
			throw error;
		}
		return (await roleProfile(user.id_usuario)) as User;
	}
	async update(id: number, input: any) {
		const { rol_ids: _roleIds, role_ids: _roleIdsAlt, rol_id: _rolId, rolId: _rolIdAlt, password, principalAdminPassword, adminAuthorizationPassword, ...userInput } = input;
		const singleRoleId = await this.resolveSingleRoleId(input, false);
		const roleIds = singleRoleId !== null ? [singleRoleId] : undefined;
		const principal = await getPrincipalAdmin();
		const isTargetPrincipal = principal && Number(principal.id_usuario) === Number(id);

		if (isTargetPrincipal) {
			if (userInput.estado && String(userInput.estado).toUpperCase() !== 'ACTIVO') {
				throw Object.assign(new Error('El Administrador Principal está protegido y no puede ser desactivado.'), { status: 403 });
			}
			if (Array.isArray(roleIds) && !(await this.involvesAdminRole(roleIds))) {
				throw Object.assign(new Error('No está permitido quitarle el rol de Administrador al Administrador Principal.'), { status: 403 });
			}
		}

		if (Array.isArray(roleIds)) {
			const currentProfile = await roleProfile(id);
			const wasAlreadyAdmin = (currentProfile?.roles ?? []).some((r) => ['ADMINISTRADOR', 'ADMIN'].includes(String(r).trim().toUpperCase()));
			const willBeAdmin = await this.involvesAdminRole(roleIds);
			if (willBeAdmin && !wasAlreadyAdmin) {
				await verifyPrincipalAdminAuthorization(principalAdminPassword ?? adminAuthorizationPassword);
			}
		}

		if (typeof password === 'string' && password.trim().length > 0) {
			userInput.password_hash = await hashPassword(password.trim());
		}
		if (Object.keys(userInput).length) await super.update(id, userInput);
		if (userInput.estado) {
			const nextUserState = String(userInput.estado).toUpperCase();
			if (nextUserState === 'ACTIVO') {
				await query(
					`update ${tableName('guias')}
					 set activo = true
					 where id_guia = $1 and coalesce(estado_aprobacion, 'APROBADO') = 'APROBADO'`,
					[id],
				).catch(() => {});
			} else if (nextUserState === 'INACTIVO' || nextUserState === 'BLOQUEADO') {
				await query(
					`update ${tableName('guias')}
					 set activo = false, disponibilidad = false
					 where id_guia = $1`,
					[id],
				).catch(() => {});
			}
		}
		if (singleRoleId !== null) {
			const client = await postgres.connect();
			try {
				await client.query('begin');
				await client.query(`delete from ${tableName('usuario_roles')} where id_usuario = $1`, [id]);
				await client.query(
					`insert into ${tableName('usuario_roles')} (id_usuario, id_rol) values ($1, $2)`,
					[id, singleRoleId],
				);
				await client.query('commit');
			} catch (error) {
				await client.query('rollback');
				throw error;
			} finally {
				client.release();
			}
		}
		invalidateAuthProfileCache(id);
		return (await roleProfile(id)) as User;
	}
	async remove(id: number) {
		const principal = await getPrincipalAdmin();
		if (principal && Number(principal.id_usuario) === Number(id)) {
			throw Object.assign(new Error('El Administrador Principal está protegido por seguridad y no puede ser eliminado.'), { status: 403 });
		}
		const assocRes = await query<{
			reservas_count: number;
			salidas_count: number;
			resenas_count: number;
			novedades_count: number;
		}>(
			`select
				(select count(*)::int from ${tableName('reservas')} where id_turista = $1) as reservas_count,
				(select count(*)::int from ${tableName('salidas_tour')} where id_guia = $1) as salidas_count,
				(
					(select count(*)::int from ${tableName('resenas_guia')} where id_guia = $1 or id_turista = $1)
					+ (select count(*)::int from ${tableName('resenas_tour')} where id_turista = $1)
				) as resenas_count,
				coalesce((select count(*)::int from ${tableName('salida_novedades')} where id_guia = $1), 0) as novedades_count`,
			[id],
		).catch(async () =>
			query<{ reservas_count: number; salidas_count: number; resenas_count: number; novedades_count: number }>(
				`select
					(select count(*)::int from ${tableName('reservas')} where id_turista = $1) as reservas_count,
					(select count(*)::int from ${tableName('salidas_tour')} where id_guia = $1) as salidas_count,
					(select count(*)::int from ${tableName('resenas_guia')} where id_guia = $1 or id_turista = $1) as resenas_count,
					0::int as novedades_count`,
				[id],
			),
		);
		const assoc = assocRes.rows[0] ?? { reservas_count: 0, salidas_count: 0, resenas_count: 0, novedades_count: 0 };
		const reasons: string[] = [];
		if (assoc.reservas_count > 0) reasons.push(`${assoc.reservas_count} reserva(s)`);
		if (assoc.salidas_count > 0) reasons.push(`${assoc.salidas_count} salida(s) asignada(s)`);
		if (assoc.resenas_count > 0) reasons.push(`${assoc.resenas_count} reseña(s)`);
		if (assoc.novedades_count > 0) reasons.push(`${assoc.novedades_count} novedad(es)`);

		if (reasons.length > 0) {
			await query(`update ${tableName('usuarios')} set estado = 'INACTIVO' where id_usuario = $1`, [id]);
			await query(`update ${tableName('guias')} set activo = false, disponibilidad = false where id_guia = $1`, [id]).catch(() => {});
			invalidateAuthProfileCache(id);
			const record = await roleProfile(id);
			return {
				action: 'deactivated' as const,
				associations: reasons,
				record,
				message: `No se puede eliminar este usuario, fue desactivado porque está asociado a ${reasons.join(', ')}.`,
			};
		}

		const client = await postgres.connect();
		try {
			await client.query('begin');
			await client.query(`delete from ${tableName('guia_idiomas')} where id_guia = $1`, [id]);
			await client.query(`delete from ${tableName('guia_certificaciones')} where id_guia = $1`, [id]);
			await client.query(`delete from ${tableName('guias')} where id_guia = $1`, [id]);
			await client.query(`delete from ${tableName('turistas')} where id_turista = $1`, [id]);
			await client.query(`delete from ${tableName('usuario_roles')} where id_usuario = $1`, [id]);
			await client.query('savepoint sp_pref');
			await client.query(`delete from ${tableName('preferencias_usuario')} where id_usuario = $1`, [id]).catch(async () => {
				await client.query('rollback to savepoint sp_pref');
			});
			const deleted = await client.query(`delete from ${tableName('usuarios')} where id_usuario = $1`, [id]);
			if (!deleted.rowCount) throw Object.assign(new Error('Usuario no encontrado.'), { status: 404 });
			await client.query('commit');
			invalidateAuthProfileCache(id);
			return { action: 'deleted' as const, message: 'Usuario eliminado exitosamente.' };
		} catch (error) {
			await client.query('rollback');
			throw error;
		} finally {
			client.release();
		}
	}
}

export class LanguagesRepository { async list() { return (await query<{ id_idioma: number; nombre: string }>(`select id_idioma, nombre from ${tableName('idiomas')} order by nombre`)).rows; } }
export class RolesRepository extends TableRepository<Record<string, unknown>> implements RoleRepository {
	constructor() { super('roles', 'id_rol'); }
	async list() {
		await ensureRbacSchema();
		const result = await query<Record<string, unknown>>(`
			select r.*,
				coalesce(array_agg(distinct rp.id_permiso) filter (where rp.id_permiso is not null), '{}') as permisos_ids,
				count(distinct ur.id_usuario)::int as usuarios_asignados
			from ${tableName('roles')} r
			left join ${tableName('rol_permisos')} rp on rp.id_rol = r.id_rol
			left join ${tableName('usuario_roles')} ur on ur.id_rol = r.id_rol
			group by r.id_rol
			order by r.id_rol asc
		`);
		return result.rows.map((row) => ({ ...row, activo: row.activo !== false }));
	}
	async get(id: number) {
		await ensureRbacSchema();
		const result = await query<Record<string, unknown>>(`
			select r.*,
				coalesce(array_agg(distinct rp.id_permiso) filter (where rp.id_permiso is not null), '{}') as permisos_ids,
				count(distinct ur.id_usuario)::int as usuarios_asignados
			from ${tableName('roles')} r
			left join ${tableName('rol_permisos')} rp on rp.id_rol = r.id_rol
			left join ${tableName('usuario_roles')} ur on ur.id_rol = r.id_rol
			where r.id_rol = $1
			group by r.id_rol
		`, [id]);
		const row = rowOrFail(result.rows);
		return { ...row, activo: row.activo !== false };
	}
	async create(input: Record<string, unknown>) {
		await ensureRbacSchema();
		const rawName = String(input.nombre ?? '').trim().toLocaleUpperCase('es-CO');
		if (!rawName) {
			throw Object.assign(new Error('El nombre del rol es obligatorio.'), { status: 400 });
		}
		const duplicate = await query(
			`select 1 from ${tableName('roles')}
			 where upper(translate(trim(nombre), 'áéíóúÁÉÍÓÚüÜ', 'aeiouAEIOUuU')) = upper(translate(trim($1), 'áéíóúÁÉÍÓÚüÜ', 'aeiouAEIOUuU'))
			 limit 1`,
			[rawName],
		);
		if (duplicate.rowCount) {
			throw Object.assign(new Error(`Ya existe un rol registrado con el nombre "${rawName}".`), { status: 409 });
		}
		const { permisos_ids: permissionIds, ...roleData } = input;
		const client = await postgres.connect();
		try {
			await client.query('begin');
			const createdRes = await client.query<{ id_rol: number }>(
				`insert into ${tableName('roles')} (nombre, descripcion, activo)
				 values ($1, $2, $3)
				 returning id_rol`,
				[rawName, roleData.descripcion ? String(roleData.descripcion).trim() : null, roleData.activo !== false],
			);
			const roleId = Number(createdRes.rows[0]?.id_rol);
			const uniquePermIds = Array.from(
				new Set((Array.isArray(permissionIds) ? permissionIds : []).map((id) => Number(id)).filter((id) => Number.isSafeInteger(id) && id > 0)),
			);
			for (const permissionId of uniquePermIds) {
				await client.query(
					`insert into ${tableName('rol_permisos')} (id_rol, id_permiso) values ($1, $2) on conflict do nothing`,
					[roleId, permissionId],
				);
			}
			await client.query('commit');
			invalidateAuthProfileCache();
			return this.get(roleId);
		} catch (error) {
			await client.query('rollback');
			throw error;
		} finally {
			client.release();
		}
	}
	async update(id: number, input: Record<string, unknown>) {
		await ensureRbacSchema();
		const existing = (await this.get(id)) as Record<string, unknown>;
		const currentName = String(existing.nombre ?? '').trim();
		const isPrincipalAdminRole = currentName.toUpperCase() === 'ADMINISTRADOR';
		const rawName = (input.nombre !== undefined ? String(input.nombre) : currentName).trim().toLocaleUpperCase('es-CO');
		if (!rawName) {
			throw Object.assign(new Error('El nombre del rol es obligatorio.'), { status: 400 });
		}
		if (isPrincipalAdminRole) {
			if (rawName.toUpperCase() !== 'ADMINISTRADOR') {
				throw Object.assign(new Error('El nombre del rol ADMINISTRADOR principal está protegido y no puede cambiarse.'), { status: 403 });
			}
			if (input.activo === false) {
				throw Object.assign(new Error('El rol ADMINISTRADOR principal está protegido y no puede desactivarse.'), { status: 403 });
			}
		}
		const duplicate = await query(
			`select 1 from ${tableName('roles')}
			 where id_rol <> $1
			   and upper(translate(trim(nombre), 'áéíóúÁÉÍÓÚüÜ', 'aeiouAEIOUuU')) = upper(translate(trim($2), 'áéíóúÁÉÍÓÚüÜ', 'aeiouAEIOUuU'))
			 limit 1`,
			[id, rawName],
		);
		if (duplicate.rowCount) {
			throw Object.assign(new Error(`Ya existe otro rol registrado con el nombre "${rawName}".`), { status: 409 });
		}
		const { permisos_ids: permissionIds, ...roleData } = input;
		const client = await postgres.connect();
		try {
			await client.query('begin');
			if (Object.keys(roleData).length) {
				await client.query(
					`update ${tableName('roles')}
					 set nombre = $1,
					     descripcion = $2,
					     activo = $3
					 where id_rol = $4`,
					[
						rawName,
						roleData.descripcion !== undefined ? (roleData.descripcion ? String(roleData.descripcion).trim() : null) : existing.descripcion,
						roleData.activo !== undefined ? Boolean(roleData.activo) : existing.activo !== false,
						id,
					],
				);
			}
			if (Array.isArray(permissionIds) && !isPrincipalAdminRole) {
				await client.query(`delete from ${tableName('rol_permisos')} where id_rol = $1`, [id]);
				const uniquePermIds = Array.from(
					new Set(permissionIds.map((pid) => Number(pid)).filter((pid) => Number.isSafeInteger(pid) && pid > 0)),
				);
				for (const permissionId of uniquePermIds) {
					await client.query(
						`insert into ${tableName('rol_permisos')} (id_rol, id_permiso) values ($1, $2) on conflict do nothing`,
						[id, permissionId],
					);
				}
			}
			await client.query('commit');
			invalidateAuthProfileCache();
			return this.get(id);
		} catch (error) {
			await client.query('rollback');
			throw error;
		} finally {
			client.release();
		}
	}
	async remove(id: number) {
		const role = await query<{ id_rol: number; nombre: string; usuarios_asignados: number }>(
			`select r.id_rol, r.nombre, count(ur.id_usuario)::int as usuarios_asignados
			 from ${tableName('roles')} r
			 left join ${tableName('usuario_roles')} ur on ur.id_rol = r.id_rol
			 where r.id_rol = $1
			 group by r.id_rol`,
			[id],
		);
		const existingRole = role.rows[0];
		if (!existingRole) throw Object.assign(new Error('Rol no encontrado.'), { status: 404 });
		const normalizedName = existingRole.nombre
			.normalize('NFD')
			.replace(/[\u0300-\u036f]/g, '')
			.trim()
			.toUpperCase();
		if (['ADMINISTRADOR', 'GUIA', 'TURISTA'].includes(normalizedName)) {
			throw Object.assign(new Error('No se pueden eliminar los roles esenciales del sistema.'), { status: 409 });
		}
		if (existingRole.usuarios_asignados > 0) {
			await query(`update ${tableName('roles')} set activo = false where id_rol = $1`, [id]);
			invalidateAuthProfileCache();
			const record = await this.get(id);
			return {
				action: 'deactivated' as const,
				associations: [`${existingRole.usuarios_asignados} usuario(s)`],
				record,
				message: `No se puede eliminar este rol, fue desactivado porque está asociado a ${existingRole.usuarios_asignados} usuario(s).`,
			};
		}
		const client = await postgres.connect();
		try {
			await client.query('begin');
			await client.query(`delete from ${tableName('rol_permisos')} where id_rol = $1`, [id]);
			await client.query(`delete from ${tableName('roles')} where id_rol = $1`, [id]);
			await client.query('commit');
			invalidateAuthProfileCache();
			return { action: 'deleted' as const, message: 'Rol eliminado exitosamente.' };
		} catch (error) {
			await client.query('rollback');
			throw error;
		} finally {
			client.release();
		}
	}
}
export class TourCategoriesRepository extends TableRepository<Record<string, unknown>> implements TourCategoryRepository {
	private cascadeEnsured = false;
	private initialNormalizeDone = false;
	constructor() { super('categorias_tour', 'id_categoria'); }
	private async ensureConstraints() {
		if (this.cascadeEnsured) return;
		await query(`
			alter table ${tableName('categorias_tour')}
			alter column id_categoria set generated by default
		`).catch(() => {});
		await query(`
			alter table ${tableName('tours')}
			alter column id_categoria drop not null
		`).catch(() => {});
		await query(`
			alter table ${tableName('tours')}
			drop constraint if exists fk_tours_categoria,
			add constraint fk_tours_categoria foreign key (id_categoria) references ${tableName('categorias_tour')}(id_categoria) on update cascade on delete set null
		`);
		this.cascadeEnsured = true;
	}
	private async normalizeIds() {
		await this.ensureConstraints();
		const check = await query<{ has_gap: boolean }>(`
			select exists (
				select 1 from (
					select id_categoria, row_number() over (order by id_categoria asc)::int as rn
					from ${tableName('categorias_tour')}
				) t where id_categoria <> rn
			) as has_gap
		`);
		if (!check.rows[0]?.has_gap) return;
		await query(`
			with ordered as (
				select id_categoria as old_id, row_number() over (order by id_categoria asc)::int as new_id
				from ${tableName('categorias_tour')}
			)
			update ${tableName('categorias_tour')} c
			set id_categoria = -o.new_id
			from ordered o
			where c.id_categoria = o.old_id and o.old_id <> o.new_id
		`);
		await query(`
			update ${tableName('categorias_tour')}
			set id_categoria = -id_categoria
			where id_categoria < 0
		`);
		await query(
			`select setval(pg_get_serial_sequence('artetours.categorias_tour', 'id_categoria'), coalesce((select max(id_categoria) from ${tableName('categorias_tour')}), 1), true)`,
		);
	}
	async list() {
		if (!this.initialNormalizeDone) {
			await this.normalizeIds();
			this.initialNormalizeDone = true;
		}
		const result = await query<Record<string, unknown>>(`
			select c.*,
				not exists (select 1 from ${tableName('tours')} t where t.id_categoria = c.id_categoria) as puede_eliminar
			from ${tableName('categorias_tour')} c
			order by c.id_categoria asc
		`);
		return result.rows;
	}
	async remove(id: number) {
		await this.ensureConstraints();
		const assoc = await query<{ tours_count: number }>(
			`select count(*)::int as tours_count from ${tableName('tours')} where id_categoria = $1`,
			[id],
		);
		const toursCount = assoc.rows[0]?.tours_count ?? 0;
		if (toursCount > 0) {
			const updated = await super.update(id, { activo: false });
			return {
				action: 'deactivated' as const,
				associations: [`${toursCount} tour(s)`],
				record: updated,
				message: `No se puede eliminar esta categoría, fue desactivada porque está asociada a ${toursCount} tour(s).`,
			};
		}
		await super.remove(id);
		await this.normalizeIds();
		return { action: 'deleted' as const, message: 'Categoría eliminada exitosamente.' };
	}
	async create(input: Record<string, unknown>) {
		await this.ensureConstraints();
		if (!this.initialNormalizeDone) {
			await this.normalizeIds();
			this.initialNormalizeDone = true;
		}
		const nombre = String(input.nombre ?? '').trim();
		const checkAndNext = await query<{ exists_name: boolean; next_id: number }>(
			`select
				exists (select 1 from ${tableName('categorias_tour')} where lower(trim(nombre)) = lower($1)) as exists_name,
				coalesce(
					(select min(s.id) from generate_series(1, coalesce((select max(id_categoria) from ${tableName('categorias_tour')}), 0) + 1) as s(id)
					 where not exists (select 1 from ${tableName('categorias_tour')} c where c.id_categoria = s.id)),
					1
				)::int as next_id`,
			[nombre],
		);
		if (checkAndNext.rows[0]?.exists_name) {
			throw Object.assign(new Error('Ya existe una categoría de tour con ese nombre.'), { status: 409 });
		}
		const nextId = checkAndNext.rows[0]?.next_id ?? 1;
		try {
			const created = await super.create({ ...input, id_categoria: nextId, nombre });
			query(
				`select setval(pg_get_serial_sequence('artetours.categorias_tour', 'id_categoria'), coalesce((select max(id_categoria) from ${tableName('categorias_tour')}), 1), true)`,
			).catch(() => {});
			return created;
		} catch (error) {
			if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23505') {
				throw Object.assign(new Error('Ya existe una categoría de tour con ese nombre.'), { status: 409 });
			}
			throw error;
		}
	}
	async update(id: number, input: Record<string, unknown>) {
		const nombre = typeof input.nombre === 'string' ? input.nombre.trim() : undefined;
		if (nombre !== undefined) {
			const existing = await query(
				`select 1 from ${tableName('categorias_tour')}
				 where lower(trim(nombre)) = lower($1) and id_categoria <> $2`,
				[nombre, id],
			);
			if (existing.rowCount) {
				throw Object.assign(new Error('Ya existe una categoría de tour con ese nombre.'), { status: 409 });
			}
		}
		try {
			return await super.update(id, { ...input, ...(nombre !== undefined ? { nombre } : {}) });
		} catch (error) {
			if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23505') {
				throw Object.assign(new Error('Ya existe una categoría de tour con ese nombre.'), { status: 409 });
			}
			throw error;
		}
	}
}
export class TourDeparturesRepository extends TableRepository<Record<string, unknown>> implements TourDepartureRepository {
	constructor() { super('salidas_tour', 'id_salida'); }
	async list() {
		const result = await query<Record<string, unknown>>(`
			select s.*,
				to_char(s.fecha_salida, 'YYYY-MM-DD') as fecha_salida,
				to_char(s.hora_salida, 'HH24:MI') as hora_salida,
				coalesce(to_char(s.hora_finalizacion, 'HH24:MI'), '') as hora_finalizacion,
				t.nombre as tour_nombre,
				t.precio_base as tour_precio_base,
				t.punto_encuentro as tour_punto_encuentro,
				trim(coalesce(ug.nombre, '') || ' ' || coalesce(ug.apellido, '')) as guia_nombre,
				(
					not exists (select 1 from ${tableName('reservas')} r where r.id_salida = s.id_salida)
					and not exists (select 1 from ${tableName('salida_novedades')} sn where sn.id_salida = s.id_salida)
				) as puede_eliminar
			from ${tableName('salidas_tour')} s
			left join ${tableName('tours')} t on t.id_tour = s.id_tour
			left join ${tableName('guias')} g on g.id_guia = s.id_guia
			left join ${tableName('usuarios')} ug on ug.id_usuario = g.id_guia
			order by s.id_salida asc
		`);
		return result.rows;
	}
	async get(id: number) {
		const result = await query<Record<string, unknown>>(`
			select s.*,
				to_char(s.fecha_salida, 'YYYY-MM-DD') as fecha_salida,
				to_char(s.hora_salida, 'HH24:MI') as hora_salida,
				coalesce(to_char(s.hora_finalizacion, 'HH24:MI'), '') as hora_finalizacion,
				t.nombre as tour_nombre,
				t.precio_base as tour_precio_base,
				t.punto_encuentro as tour_punto_encuentro,
				trim(coalesce(ug.nombre, '') || ' ' || coalesce(ug.apellido, '')) as guia_nombre
			from ${tableName('salidas_tour')} s
			left join ${tableName('tours')} t on t.id_tour = s.id_tour
			left join ${tableName('guias')} g on g.id_guia = s.id_guia
			left join ${tableName('usuarios')} ug on ug.id_usuario = g.id_guia
			where s.id_salida = $1
		`, [id]);
		return rowOrFail(result.rows);
	}
	private normalizePayload(input: Record<string, unknown>) {
		const payload = { ...input };
		if (payload.hora_finalizacion === '') payload.hora_finalizacion = null;
		if (payload.id_guia === '' || payload.id_guia === '__none__') payload.id_guia = null;
		return payload;
	}
	async create(input: Record<string, unknown>) {
		try {
			const created = await super.create(this.normalizePayload(input));
			return this.get(Number(created.id_salida));
		} catch (error) {
			if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23505') {
				throw Object.assign(new Error('Ya existe una salida programada para ese tour en la misma fecha y hora.'), { status: 409 });
			}
			throw error;
		}
	}
	async update(id: number, input: Record<string, unknown>) {
		try {
			await super.update(id, this.normalizePayload(input));
			return this.get(id);
		} catch (error) {
			if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23505') {
				throw Object.assign(new Error('Ya existe otra salida programada para ese tour en la misma fecha y hora.'), { status: 409 });
			}
			throw error;
		}
	}
	async remove(id: number) {
		const assocRes = await query<{ reservas_count: number; novedades_count: number }>(
			`select
				(select count(*)::int from ${tableName('reservas')} where id_salida = $1) as reservas_count,
				coalesce((select count(*)::int from ${tableName('salida_novedades')} where id_salida = $1), 0) as novedades_count`,
			[id],
		).catch(async () =>
			query<{ reservas_count: number; novedades_count: number }>(
				`select (select count(*)::int from ${tableName('reservas')} where id_salida = $1) as reservas_count, 0::int as novedades_count`,
				[id],
			),
		);
		const assoc = assocRes.rows[0] ?? { reservas_count: 0, novedades_count: 0 };
		const reasons: string[] = [];
		if (assoc.reservas_count > 0) reasons.push(`${assoc.reservas_count} reserva(s)`);
		if (assoc.novedades_count > 0) reasons.push(`${assoc.novedades_count} novedad(es)`);

		if (reasons.length > 0) {
			await super.update(id, { estado: 'CANCELADA' });
			const record = await this.get(id);
			return {
				action: 'deactivated' as const,
				associations: reasons,
				record,
				message: `No se puede eliminar esta salida, fue desactivada (CANCELADA) porque está asociada a ${reasons.join(', ')}.`,
			};
		}
		await super.remove(id);
		return { action: 'deleted' as const, message: 'Salida eliminada exitosamente.' };
	}
}

export class SalesRepository extends TableRepository<Record<string, unknown>> implements SaleRepository {
	constructor() { super('ventas', 'id_venta'); }
	async list() {
		const result = await query<Record<string, unknown>>(`
			select v.*,
				v.subtotal::float8 as subtotal,
				v.impuestos::float8 as impuestos,
				v.descuento::float8 as descuento,
				v.total::float8 as total,
				to_char(v.fecha_venta, 'YYYY-MM-DD') as fecha_venta,
				r.codigo_reserva,
				r.id_turista,
				r.id_salida,
				r.cantidad_adultos,
				r.cantidad_ninos,
				r.precio_unitario::float8 as reserva_precio_unitario,
				r.subtotal::float8 as reserva_subtotal,
				r.descuento::float8 as reserva_descuento,
				r.total::float8 as reserva_total,
				trim(coalesce(u.nombre, '') || ' ' || coalesce(u.apellido, '')) as cliente_nombre,
				coalesce(t.nombre, '') as tour_nombre,
				coalesce(t.precio_base, 0)::float8 as tour_precio_base,
				to_char(s.fecha_salida, 'YYYY-MM-DD') as fecha_salida,
				coalesce((
					select json_agg(json_build_object(
						'id_abono', a.id_abono,
						'id_venta', a.id_venta,
						'id_metodo_pago', a.id_metodo_pago,
						'metodo_pago', coalesce(mp.nombre, ''),
						'monto', a.monto::float8,
						'referencia', coalesce(a.referencia, ''),
						'comprobante_url', coalesce(a.comprobante_url, ''),
						'fecha_abono', to_char(a.fecha_abono, 'YYYY-MM-DD'),
						'observaciones', coalesce(a.observaciones, '')
					) order by a.id_abono asc)
					from ${tableName('abonos')} a
					left join ${tableName('metodos_pago')} mp on mp.id_metodo_pago = a.id_metodo_pago
					where a.id_venta = v.id_venta
				), '[]'::json) as abonos,
				false as puede_eliminar
			from ${tableName('ventas')} v
			left join ${tableName('reservas')} r on r.id_reserva = v.id_reserva
			left join ${tableName('turistas')} tu on tu.id_turista = r.id_turista
			left join ${tableName('usuarios')} u on u.id_usuario = tu.id_turista
			left join ${tableName('salidas_tour')} s on s.id_salida = r.id_salida
			left join ${tableName('tours')} t on t.id_tour = s.id_tour
			order by v.id_venta asc
		`);
		return result.rows;
	}
	async get(id: number) {
		const result = await query<Record<string, unknown>>(`
			select v.*,
				v.subtotal::float8 as subtotal,
				v.impuestos::float8 as impuestos,
				v.descuento::float8 as descuento,
				v.total::float8 as total,
				to_char(v.fecha_venta, 'YYYY-MM-DD') as fecha_venta,
				r.codigo_reserva,
				r.id_turista,
				r.id_salida,
				r.cantidad_adultos,
				r.cantidad_ninos,
				r.precio_unitario::float8 as reserva_precio_unitario,
				r.subtotal::float8 as reserva_subtotal,
				r.descuento::float8 as reserva_descuento,
				r.total::float8 as reserva_total,
				trim(coalesce(u.nombre, '') || ' ' || coalesce(u.apellido, '')) as cliente_nombre,
				coalesce(t.nombre, '') as tour_nombre,
				coalesce(t.precio_base, 0)::float8 as tour_precio_base,
				to_char(s.fecha_salida, 'YYYY-MM-DD') as fecha_salida,
				coalesce((
					select json_agg(json_build_object(
						'id_abono', a.id_abono,
						'id_venta', a.id_venta,
						'id_metodo_pago', a.id_metodo_pago,
						'metodo_pago', coalesce(mp.nombre, ''),
						'monto', a.monto::float8,
						'referencia', coalesce(a.referencia, ''),
						'comprobante_url', coalesce(a.comprobante_url, ''),
						'fecha_abono', to_char(a.fecha_abono, 'YYYY-MM-DD'),
						'observaciones', coalesce(a.observaciones, '')
					) order by a.id_abono asc)
					from ${tableName('abonos')} a
					left join ${tableName('metodos_pago')} mp on mp.id_metodo_pago = a.id_metodo_pago
					where a.id_venta = v.id_venta
				), '[]'::json) as abonos
			from ${tableName('ventas')} v
			left join ${tableName('reservas')} r on r.id_reserva = v.id_reserva
			left join ${tableName('turistas')} tu on tu.id_turista = r.id_turista
			left join ${tableName('usuarios')} u on u.id_usuario = tu.id_turista
			left join ${tableName('salidas_tour')} s on s.id_salida = r.id_salida
			left join ${tableName('tours')} t on t.id_tour = s.id_tour
			where v.id_venta = $1
		`, [id]);
		return rowOrFail(result.rows);
	}
	private async syncPaidSaleEffects(idVenta: number) {
		await new PaymentsRepository().ensureApprovalSchema();
		const res = await query<{ id_reserva: number | null; estado: string; total: number; abonado_aprobado: number }>(`
			select v.id_reserva, v.estado::text as estado, v.total::float8 as total,
				coalesce((
					select sum(a.monto)::float8
					from ${tableName('abonos')} a
					where a.id_venta = v.id_venta
					  and coalesce(a.estado_aprobacion, 'APROBADO') = 'APROBADO'
				), 0)::float8 as abonado_aprobado
			from ${tableName('ventas')} v
			where v.id_venta = $1
		`, [idVenta]);
		const sale = res.rows[0];
		if (!sale || sale.estado !== 'PAGADA') return;
		if (sale.abonado_aprobado < sale.total) {
			await query(
				`update ${tableName('abonos')}
				 set estado_aprobacion = 'APROBADO',
				     motivo_rechazo = null,
				     fecha_revision = coalesce(fecha_revision, current_timestamp)
				 where id_venta = $1 and coalesce(estado_aprobacion, 'APROBADO') = 'PENDIENTE'`,
				[idVenta],
			);
		}
		if (sale.id_reserva) {
			await query(
				`update ${tableName('reservas')}
				 set estado = 'CONFIRMADA'
				 where id_reserva = $1 and estado = 'PENDIENTE'`,
				[sale.id_reserva],
			);
		}
	}
	async create(input: Record<string, unknown>) {
		const { abono_inicial, id_metodo_pago_inicial, referencia_inicial, ...rawPayload } = input;
		const payload: Record<string, unknown> = { ...rawPayload };
		if (!payload.numero_venta || String(payload.numero_venta).trim() === '') {
			const seqRes = await query<{ next_num: number }>(`select coalesce(max(id_venta), 0)::int + 1 as next_num from ${tableName('ventas')}`);
			const nextNum = seqRes.rows[0]?.next_num ?? 1;
			const year = new Date().getFullYear();
			payload.numero_venta = `FAC-${year}-${String(nextNum).padStart(4, '0')}`;
		}
		if (payload.impuestos === undefined || payload.impuestos === null || payload.impuestos === '') {
			payload.impuestos = 0;
		}
		if (payload.descuento === undefined || payload.descuento === null || payload.descuento === '') {
			payload.descuento = 0;
		}
		try {
			const created = await super.create(payload);
			const idVenta = Number(created.id_venta);
			const montoAbono = Number(abono_inicial ?? 0);
			if (Number.isFinite(montoAbono) && montoAbono > 0) {
				const metodoId = Number(id_metodo_pago_inicial || 1);
				await new PaymentsRepository().create({
					id_venta: idVenta,
					id_metodo_pago: metodoId,
					monto: montoAbono,
					referencia: String(referencia_inicial ?? 'Abono inicial en venta'),
					fecha_abono: payload.fecha_venta ?? new Date().toISOString().split('T')[0],
				});
			}
			await this.syncPaidSaleEffects(idVenta);
			return this.get(idVenta);
		} catch (error) {
			if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23505') {
				throw Object.assign(new Error('Ya existe una venta registrada para esta reserva o con ese número de factura.'), { status: 409 });
			}
			throw error;
		}
	}
	async update(id: number, input: Record<string, unknown>) {
		const { abono_inicial, id_metodo_pago_inicial, referencia_inicial, ...rawPayload } = input;
		await super.update(id, rawPayload);
		const montoAbono = Number(abono_inicial ?? 0);
		if (Number.isFinite(montoAbono) && montoAbono > 0) {
			const metodoId = Number(id_metodo_pago_inicial || 1);
			await new PaymentsRepository().create({
				id_venta: Number(id),
				id_metodo_pago: metodoId,
				monto: montoAbono,
				referencia: String(referencia_inicial ?? 'Abono registrado desde venta'),
				fecha_abono: rawPayload.fecha_venta ?? new Date().toISOString().split('T')[0],
			});
		}
		await this.syncPaidSaleEffects(Number(id));
		return this.get(id);
	}
	async remove(_id: number) {
		throw Object.assign(
			new Error('Las ventas no se pueden eliminar por trazabilidad contable. Si necesitas anularla, cambia su estado a CANCELADA.'),
			{ status: 403 },
		);
	}
}

export class PaymentsRepository extends TableRepository<Record<string, unknown>> implements PaymentRepository {
	private static approvalSchemaEnsured = false;
	constructor() { super('abonos', 'id_abono'); }
	async ensureApprovalSchema() {
		if (PaymentsRepository.approvalSchemaEnsured) return;
		await query(`
			alter table ${tableName('abonos')}
			add column if not exists estado_aprobacion varchar(20) not null default 'APROBADO',
			add column if not exists motivo_rechazo text null,
			add column if not exists revisado_por bigint null references ${tableName('usuarios')}(id_usuario) on delete set null,
			add column if not exists fecha_revision timestamptz null
		`).catch(() => {});
		tableColumnsCache.delete('abonos');
		PaymentsRepository.approvalSchemaEnsured = true;
	}
	private async syncSaleStatus(idVenta: number) {
		await this.ensureApprovalSchema();
		const vid = Number(idVenta);
		if (!Number.isFinite(vid) || vid <= 0) return;
		const res = await query<{ id_reserva: number; total: number; estado: string; abonado: number; reserva_estado: string }>(`
			select v.id_reserva, v.total::float8 as total, v.estado::text as estado,
				coalesce((
					select sum(a.monto)::float8
					from ${tableName('abonos')} a
					where a.id_venta = v.id_venta
					  and coalesce(a.estado_aprobacion, 'APROBADO') = 'APROBADO'
				), 0)::float8 as abonado,
				coalesce(r.estado::text, 'PENDIENTE') as reserva_estado
			from ${tableName('ventas')} v
			left join ${tableName('reservas')} r on r.id_reserva = v.id_reserva
			where v.id_venta = $1
		`, [vid]);
		const sale = res.rows[0];
		if (!sale || sale.estado === 'CANCELADA') return;
		const nextEstado = sale.abonado >= sale.total && sale.total > 0
			? 'PAGADA'
			: sale.abonado > 0
				? 'PARCIAL'
				: 'PENDIENTE';
		if (nextEstado !== sale.estado) {
			await query(`update ${tableName('ventas')} set estado = $1 where id_venta = $2`, [nextEstado, vid]);
		}
		if (sale.id_reserva && !['CANCELADA', 'COMPLETADA'].includes(sale.reserva_estado)) {
			if (sale.abonado > 0 && sale.reserva_estado === 'PENDIENTE') {
				await query(`update ${tableName('reservas')} set estado = 'CONFIRMADA' where id_reserva = $1`, [sale.id_reserva]);
			} else if (sale.abonado <= 0 && sale.reserva_estado === 'CONFIRMADA') {
				await query(`update ${tableName('reservas')} set estado = 'PENDIENTE' where id_reserva = $1`, [sale.id_reserva]);
			}
		}
	}
	async list() {
		await this.ensureApprovalSchema();
		const result = await query<Record<string, unknown>>(`
			select a.*,
				a.monto::float8 as monto,
				coalesce(a.estado_aprobacion, 'APROBADO') as estado_aprobacion,
				to_char(a.fecha_abono, 'YYYY-MM-DD') as fecha_abono,
				to_char(a.fecha_revision, 'YYYY-MM-DD HH24:MI') as fecha_revision,
				case
					when a.revisado_por is not null then trim(coalesce(ur.nombre, '') || ' ' || coalesce(ur.apellido, ''))
					else null
				end as revisado_por_nombre,
				(c.id_abono is not null or coalesce(a.comprobante_url, '') <> '') as tiene_comprobante,
				c.mime_type as comprobante_mime,
				coalesce(mp.nombre, '') as metodo_pago,
				coalesce(v.numero_venta, '') as numero_venta,
				coalesce(v.total, 0)::float8 as venta_total,
				coalesce(v.estado::text, 'PENDIENTE') as venta_estado,
				v.id_reserva as id_reserva,
				coalesce(r.estado::text, 'PENDIENTE') as reserva_estado,
				coalesce(r.codigo_reserva, '') as codigo_reserva,
				trim(coalesce(u.nombre, '') || ' ' || coalesce(u.apellido, '')) as cliente_nombre,
				coalesce(t.nombre, '') as tour_nombre,
				false as puede_eliminar
			from ${tableName('abonos')} a
			left join ${tableName('comprobantes_abono')} c on c.id_abono = a.id_abono
			left join ${tableName('usuarios')} ur on ur.id_usuario = a.revisado_por
			left join ${tableName('metodos_pago')} mp on mp.id_metodo_pago = a.id_metodo_pago
			left join ${tableName('ventas')} v on v.id_venta = a.id_venta
			left join ${tableName('reservas')} r on r.id_reserva = v.id_reserva
			left join ${tableName('turistas')} tu on tu.id_turista = r.id_turista
			left join ${tableName('usuarios')} u on u.id_usuario = tu.id_turista
			left join ${tableName('salidas_tour')} s on s.id_salida = r.id_salida
			left join ${tableName('tours')} t on t.id_tour = s.id_tour
			order by a.id_abono desc
		`);
		return result.rows;
	}
	async get(id: number) {
		await this.ensureApprovalSchema();
		const result = await query<Record<string, unknown>>(`
			select a.*,
				a.monto::float8 as monto,
				coalesce(a.estado_aprobacion, 'APROBADO') as estado_aprobacion,
				to_char(a.fecha_abono, 'YYYY-MM-DD') as fecha_abono,
				to_char(a.fecha_revision, 'YYYY-MM-DD HH24:MI') as fecha_revision,
				case
					when a.revisado_por is not null then trim(coalesce(ur.nombre, '') || ' ' || coalesce(ur.apellido, ''))
					else null
				end as revisado_por_nombre,
				(c.id_abono is not null or coalesce(a.comprobante_url, '') <> '') as tiene_comprobante,
				c.mime_type as comprobante_mime,
				coalesce(mp.nombre, '') as metodo_pago,
				coalesce(v.numero_venta, '') as numero_venta,
				coalesce(v.total, 0)::float8 as venta_total,
				coalesce(v.estado::text, 'PENDIENTE') as venta_estado,
				v.id_reserva as id_reserva,
				coalesce(r.estado::text, 'PENDIENTE') as reserva_estado,
				coalesce(r.codigo_reserva, '') as codigo_reserva,
				trim(coalesce(u.nombre, '') || ' ' || coalesce(u.apellido, '')) as cliente_nombre,
				coalesce(t.nombre, '') as tour_nombre
			from ${tableName('abonos')} a
			left join ${tableName('comprobantes_abono')} c on c.id_abono = a.id_abono
			left join ${tableName('usuarios')} ur on ur.id_usuario = a.revisado_por
			left join ${tableName('metodos_pago')} mp on mp.id_metodo_pago = a.id_metodo_pago
			left join ${tableName('ventas')} v on v.id_venta = a.id_venta
			left join ${tableName('reservas')} r on r.id_reserva = v.id_reserva
			left join ${tableName('turistas')} tu on tu.id_turista = r.id_turista
			left join ${tableName('usuarios')} u on u.id_usuario = tu.id_turista
			left join ${tableName('salidas_tour')} s on s.id_salida = r.id_salida
			left join ${tableName('tours')} t on t.id_tour = s.id_tour
			where a.id_abono = $1
		`, [id]);
		return rowOrFail(result.rows);
	}
	async create(input: Record<string, unknown>) {
		await this.ensureApprovalSchema();
		const created = await super.create(input);
		await this.syncSaleStatus(Number(created.id_venta));
		return this.get(Number(created.id_abono));
	}
	async update(id: number, input: Record<string, unknown>) {
		await this.ensureApprovalSchema();
		const updated = await super.update(id, input);
		await this.syncSaleStatus(Number(updated.id_venta));
		return this.get(id);
	}
	async review(id: number, decision: 'APROBADO' | 'RECHAZADO', actorUserId?: number | null, motivoRechazo?: string | null) {
		await this.ensureApprovalSchema();
		const current = await this.get(id);
		const idVenta = Number(current.id_venta);
		const motivo = decision === 'RECHAZADO'
			? String(motivoRechazo ?? '').trim()
			: null;
		if (decision === 'RECHAZADO' && (!motivo || motivo.length < 3)) {
			throw Object.assign(new Error('Debes indicar el motivo del rechazo (mínimo 3 caracteres).'), { status: 400 });
		}
		await query(
			`update ${tableName('abonos')}
			 set estado_aprobacion = $2,
			     motivo_rechazo = $3,
			     revisado_por = $4,
			     fecha_revision = current_timestamp
			 where id_abono = $1`,
			[id, decision, motivo, actorUserId ?? null],
		);
		await this.syncSaleStatus(idVenta);
		return this.get(id);
	}
	async remove(_id: number) {
		throw Object.assign(
			new Error('Los abonos no se pueden eliminar por trazabilidad financiera y auditoría. Usa la revisión del comprobante para rechazar un pago si corresponde.'),
			{ status: 403 },
		);
	}
}
export class PaymentReceiptsRepository {
	async save(paymentId: number, mimeType: string, content: Buffer) {
		const client = await postgres.connect();
		try {
			await client.query('begin');
			const payment = await client.query<{ id_abono: number }>(
				`select id_abono from ${tableName('abonos')} where id_abono = $1 for update`,
				[paymentId],
			);
			if (!payment.rows[0]) throw Object.assign(new Error('Abono no encontrado.'), { status: 404 });
			await client.query(
				`insert into ${tableName('comprobantes_abono')} (id_abono, mime_type, contenido)
				 values ($1, $2, $3)
				 on conflict (id_abono) do update
				 set mime_type = excluded.mime_type, contenido = excluded.contenido, fecha_subida = current_timestamp`,
				[paymentId, mimeType, content],
			);
			await client.query(
				`update ${tableName('abonos')} set comprobante_url = $2 where id_abono = $1`,
				[paymentId, `/payments/${paymentId}/comprobante`],
			);
			await client.query('commit');
			return { comprobante_url: `/payments/${paymentId}/comprobante` };
		} catch (error) {
			await client.query('rollback');
			throw error;
		} finally {
			client.release();
		}
	}

	async get(paymentId: number) {
		const result = await query<{ mime_type: string; contenido: Buffer }>(
			`select c.mime_type, c.contenido
			 from ${tableName('comprobantes_abono')} c
			 join ${tableName('abonos')} a on a.id_abono = c.id_abono
			 where a.id_abono = $1`,
			[paymentId],
		);
		return result.rows[0] ?? null;
	}
}
export class PaymentMethodsRepository { async list() { return (await query<{ id_metodo_pago: number; nombre: string }>(`select id_metodo_pago, nombre from ${tableName('metodos_pago')} where activo = true order by nombre`)).rows; } }
let permissionsCache: Array<{
	id_permiso: number;
	nombre: string;
	descripcion: string;
	modulo: string;
	modulo_label: string;
	accion: string;
	order: number;
}> | null = null;

export class PermissionsRepository {
	async list() {
		if (permissionsCache) return permissionsCache;
		await ensureRbacSchema();
		const rows = (await query<{ id_permiso: number; nombre: string; descripcion: string }>(`select id_permiso, nombre, descripcion from ${tableName('permisos')} order by id_permiso`)).rows;
		const catalogMap = new Map(SYSTEM_PERMISSIONS_CATALOG.map((p, index) => [p.codigo.toLowerCase(), { ...p, order: index }]));
		const modularRows = rows
			.filter((r) => catalogMap.has(String(r.nombre || '').toLowerCase()))
			.map((r) => {
				const meta = catalogMap.get(String(r.nombre || '').toLowerCase())!;
				return {
					id_permiso: Number(r.id_permiso),
					nombre: meta.codigo,
					descripcion: meta.descripcion,
					modulo: meta.modulo,
					modulo_label: meta.moduloLabel,
					accion: meta.accion,
					order: meta.order,
				};
			})
			.sort((a, b) => a.order - b.order);
		if (modularRows.length > 0) {
			permissionsCache = modularRows;
			return modularRows;
		}
		return rows;
	}
}

const tourImageCache = new Map<number, { kind: 'binary'; mime: string; buffer: Buffer } | { kind: 'redirect'; url: string }>();

export function invalidateTourImageCache(tourId: number) {
	tourImageCache.delete(Number(tourId));
}

export async function getTourPrimaryImageAsset(tourId: number) {
	const key = Number(tourId);
	const cached = tourImageCache.get(key);
	if (cached) return cached;
	const imgRes = await query<{ url: string }>(`
		select url
		from ${tableName('tour_imagenes')}
		where id_tour = $1
			and url is not null
			and btrim(left(url, 120)) <> ''
			and left(url, 120) not ilike '%ejemplo.com%'
		order by principal desc, orden asc, id_imagen asc
		limit 1
	`, [key]);
	const rawUrl = String(imgRes.rows[0]?.url ?? '').trim();
	if (!rawUrl) return null;
	const dataMatch = rawUrl.match(/^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i);
	let entry: { kind: 'binary'; mime: string; buffer: Buffer } | { kind: 'redirect'; url: string } | null = null;
	if (dataMatch) {
		entry = { kind: 'binary', mime: dataMatch[1]!, buffer: Buffer.from(dataMatch[2]!, 'base64') };
	} else if (/^https?:\/\//i.test(rawUrl)) {
		entry = { kind: 'redirect', url: rawUrl };
	}
	if (entry) {
		if (tourImageCache.size >= 60) {
			const firstKey = tourImageCache.keys().next().value;
			if (firstKey !== undefined) tourImageCache.delete(firstKey);
		}
		tourImageCache.set(key, entry);
	}
	return entry;
}

export class ToursRepository extends TableRepository<Tour> implements TourRepository {
	private routeSchemaCached: boolean | null = null;
	constructor() { super('tours', 'id_tour'); }
	async routeSchemaAvailable() {
		if (this.routeSchemaCached !== null) return this.routeSchemaCached;
		const result = await query<{ table_name: string }>(`select table_name from information_schema.tables where table_schema = 'artetours' and table_name in ('tour_paradas', 'tour_costos')`);
		this.routeSchemaCached = result.rows.length === 2;
		return this.routeSchemaCached;
	}
	private async saveRouteRelations(idTour: number, paradas?: unknown, costos?: unknown) {
		if (!(await this.routeSchemaAvailable())) return;
		if (Array.isArray(paradas)) {
			await query(`delete from ${tableName('tour_paradas')} where id_tour = $1`, [idTour]);
			for (let idx = 0; idx < paradas.length; idx++) {
				const s = paradas[idx] as Record<string, unknown>;
				const nombre = String(s.nombre ?? '').trim();
				const direccion = String(s.direccion ?? '').trim();
				const lat = Number(s.latitud);
				const lon = Number(s.longitud);
				if (!nombre || !direccion || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
				const entradaGratuita = Boolean(s.entrada_gratuita);
				const costoEntrada = entradaGratuita ? 0 : Math.max(0, Number(s.costo_entrada_por_persona ?? 0));
				await query(
					`insert into ${tableName('tour_paradas')}
						(id_tour, nombre, direccion, latitud, longitud, orden, tiempo_permanencia_minutos, entrada_gratuita, costo_entrada_por_persona, descripcion)
					 values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
					[
						idTour,
						nombre,
						direccion,
						lat,
						lon,
						idx + 1,
						Math.max(0, Number(s.tiempo_permanencia_minutos ?? 0)),
						entradaGratuita,
						costoEntrada,
						s.descripcion ? String(s.descripcion) : null,
					],
				);
			}
		}
		if (Array.isArray(costos)) {
			await query(`delete from ${tableName('tour_costos')} where id_tour = $1`, [idTour]);
			for (const rawCost of costos as Record<string, unknown>[]) {
				const descripcion = String(rawCost.descripcion ?? '').trim();
				const valor = Math.max(0, Number(rawCost.valor ?? 0));
				if (!descripcion) continue;
				const tipoCosto = String(rawCost.tipo_costo ?? 'OTRO');
				const clasificacion = rawCost.clasificacion === 'POR_PERSONA' ? 'POR_PERSONA' : 'GENERAL';
				const aplica = rawCost.aplica !== false;
				const condicion = rawCost.condicion ? String(rawCost.condicion) : null;
				await query(
					`insert into ${tableName('tour_costos')}
						(id_tour, tipo_costo, descripcion, valor, clasificacion, aplica, condicion)
					 values ($1, $2, $3, $4, $5, $6, $7)`,
					[idTour, tipoCosto, descripcion, valor, clasificacion, aplica, condicion],
				);
			}
		}
	}
	private async savePrimaryImage(idTour: number, imagenUrl?: unknown) {
		if (imagenUrl === undefined) return;
		const url = typeof imagenUrl === 'string' ? imagenUrl.trim() : '';
		if (!url) {
			await query(`delete from ${tableName('tour_imagenes')} where id_tour = $1 and principal = true`, [idTour]);
			invalidateTourImageCache(idTour);
			return;
		}
		if (url.startsWith('/public/tours/')) return;
		const isAllowed = /^https?:\/\//i.test(url) || /^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(url);
		if (!isAllowed) return;
		const existing = await query<{ id_imagen: number }>(
			`select id_imagen from ${tableName('tour_imagenes')} where id_tour = $1 and principal = true order by orden asc, id_imagen asc limit 1`,
			[idTour],
		);
		if (existing.rows[0]) {
			await query(
				`update ${tableName('tour_imagenes')} set url = $1 where id_imagen = $2`,
				[url, existing.rows[0].id_imagen],
			);
		} else {
			await query(
				`insert into ${tableName('tour_imagenes')} (id_tour, url, titulo, principal, orden) values ($1, $2, $3, true, 1)`,
				[idTour, url, 'Imagen principal'],
			);
		}
		invalidateTourImageCache(idTour);
	}
	private pickPrimaryImageUrl(idTour: number, images: Array<{ url?: string; principal?: boolean }> = []): string {
		const valid = images.filter((img) => {
			const u = String(img?.url ?? '').trim();
			return Boolean(u) && !/ejemplo\.com/i.test(u);
		});
		const primary = valid.find((img) => img.principal) ?? valid[0];
		const raw = primary?.url ? String(primary.url).trim() : '';
		if (!raw) return '';
		if (/^data:image\//i.test(raw)) return `/public/tours/${idTour}/imagen`;
		return raw;
	}
	async get(id: number) {
		const tour = await super.get(id);
		const [imagesRes, catRes] = await Promise.all([
			query<{ id_imagen: number; id_tour: number; url: string; titulo: string | null; descripcion: string | null; principal: boolean; orden: number }>(
				`select id_imagen, id_tour,
					case when lower(left(url, 11)) = 'data:image/' then '/public/tours/' || id_tour || '/imagen?v=' || id_imagen else url end as url,
					titulo, descripcion, principal, orden
				 from ${tableName('tour_imagenes')}
				 where id_tour = $1
				 order by principal desc, orden asc, id_imagen asc`,
				[id],
			),
			(tour as any).id_categoria
				? query<{ nombre: string }>(`select nombre from ${tableName('categorias_tour')} where id_categoria = $1 limit 1`, [(tour as any).id_categoria])
				: Promise.resolve({ rows: [] as { nombre: string }[] }),
		]);
		const tour_imagenes = imagesRes.rows;
		const imagen_url = this.pickPrimaryImageUrl(id, tour_imagenes);
		const categoria_nombre = catRes.rows[0]?.nombre ?? null;
		if (!(await this.routeSchemaAvailable())) return { ...tour, categoria_nombre, imagen_url, tour_imagenes, paradas: [], costos: [], route_schema_available: false };
		const [stops, costs, reviewStats] = await Promise.all([
			query(`select * from ${tableName('tour_paradas')} where id_tour = $1 order by orden`, [id]),
			query(`select * from ${tableName('tour_costos')} where id_tour = $1 order by id_costo`, [id]),
			query<{ rating_promedio: number | null; total_resenas: number }>(
				`select round(avg(calificacion)::numeric, 1)::float8 as rating_promedio, count(*)::int as total_resenas from ${tableName('resenas_tour')} where id_tour = $1`,
				[id],
			).catch(() => ({ rows: [{ rating_promedio: null, total_resenas: 0 }] })),
		]);
		return {
			...tour,
			categoria_nombre,
			precio_base: Number((tour as any).precio_base ?? 0),
			duracion_horas: Number((tour as any).duracion_horas ?? 0),
			rating_promedio: reviewStats.rows[0]?.rating_promedio ?? null,
			total_resenas: Number(reviewStats.rows[0]?.total_resenas ?? 0),
			imagen_url,
			tour_imagenes,
			paradas: stops.rows,
			costos: costs.rows,
			route_schema_available: true,
		};
	}
	async list() {
		if (!(await this.routeSchemaAvailable())) {
			const tours = await super.list();
			const imagesRes = await query<{ id_imagen: number; id_tour: number; url: string; principal: boolean; orden: number }>(
				`select id_imagen, id_tour,
					case when lower(left(url, 11)) = 'data:image/' then '/public/tours/' || id_tour || '/imagen?v=' || id_imagen else url end as url,
					principal, orden
				 from ${tableName('tour_imagenes')}
				 order by principal desc, orden asc, id_imagen asc`,
			);
			const byTour = new Map<number, typeof imagesRes.rows>();
			for (const img of imagesRes.rows) {
				const tid = Number(img.id_tour);
				if (!byTour.has(tid)) byTour.set(tid, []);
				byTour.get(tid)!.push(img);
			}
			return tours.map((tour) => {
				const tid = Number((tour as any).id_tour);
				const imgs = byTour.get(tid) ?? [];
				return { ...tour, imagen_url: this.pickPrimaryImageUrl(tid, imgs), tour_imagenes: imgs, paradas: [], costos: [], route_schema_available: false };
			});
		}
		const result = await query<Tour & { categoria_nombre: string | null; imagen_url: string; tour_imagenes: unknown[]; paradas: unknown[]; costos: unknown[]; route_schema_available: boolean }>(`
			select t.*,
				cat.nombre as categoria_nombre,
				t.precio_base::float8 as precio_base,
				t.duracion_horas::float8 as duracion_horas,
				(select round(avg(rt.calificacion)::numeric, 1)::float8 from ${tableName('resenas_tour')} rt where rt.id_tour = t.id_tour) as rating_promedio,
				(select count(*)::int from ${tableName('resenas_tour')} rt where rt.id_tour = t.id_tour) as total_resenas,
				coalesce((
					select case
						when lower(left(ti.url, 11)) = 'data:image/' then '/public/tours/' || t.id_tour || '/imagen?v=' || ti.id_imagen
						else ti.url
					end
					from ${tableName('tour_imagenes')} ti
					where ti.id_tour = t.id_tour
						and ti.url is not null
						and btrim(left(ti.url, 120)) <> ''
						and left(ti.url, 120) not ilike '%ejemplo.com%'
					order by ti.principal desc, ti.orden asc, ti.id_imagen asc
					limit 1
				), '') as imagen_url,
				coalesce((
					select json_agg(json_build_object(
						'id_imagen', ti.id_imagen,
						'id_tour', ti.id_tour,
						'url', case when lower(left(ti.url, 11)) = 'data:image/' then '/public/tours/' || t.id_tour || '/imagen?v=' || ti.id_imagen else ti.url end,
						'titulo', ti.titulo,
						'principal', ti.principal,
						'orden', ti.orden
					) order by ti.principal desc, ti.orden asc, ti.id_imagen asc)
					from ${tableName('tour_imagenes')} ti where ti.id_tour = t.id_tour
				), '[]'::json) as tour_imagenes,
				coalesce((
					select json_agg(tp.* order by tp.orden)
					from ${tableName('tour_paradas')} tp where tp.id_tour = t.id_tour
				), '[]'::json) as paradas,
				coalesce((
					select json_agg(tc.* order by tc.id_costo)
					from ${tableName('tour_costos')} tc where tc.id_tour = t.id_tour
				), '[]'::json) as costos,
				true as route_schema_available,
				not exists (select 1 from ${tableName('salidas_tour')} s where s.id_tour = t.id_tour) as puede_eliminar
			from ${tableName('tours')} t
			left join ${tableName('categorias_tour')} cat on cat.id_categoria = t.id_categoria
			order by t.id_tour asc
		`);
		return result.rows;
	}
	async create(input: any) {
		const { paradas, costos, imagen_url, tour_imagenes: _ignoredImages, ...tourData } = input ?? {};
		const created = await super.create(tourData);
		const idTour = Number((created as any).id_tour);
		await this.saveRouteRelations(idTour, paradas, costos);
		await this.savePrimaryImage(idTour, imagen_url);
		return this.get(idTour) as any;
	}
	async update(id: number, input: any) {
		const { paradas, costos, imagen_url, tour_imagenes: _ignoredImages, ...tourData } = input ?? {};
		if (Object.keys(tourData).length > 0) {
			await super.update(id, tourData);
		}
		await this.saveRouteRelations(id, paradas, costos);
		await this.savePrimaryImage(id, imagen_url);
		return this.get(id) as any;
	}
	async remove(id: number) {
		const assoc = await query<{ salidas_count: number }>(
			`select count(*)::int as salidas_count from ${tableName('salidas_tour')} where id_tour = $1`,
			[id],
		);
		const salidasCount = assoc.rows[0]?.salidas_count ?? 0;
		if (salidasCount > 0) {
			await super.update(id, { estado: 'INACTIVO' as any });
			const record = await this.get(id);
			return {
				action: 'deactivated' as const,
				associations: [`${salidasCount} salida(s) programada(s)`],
				record,
				message: `No se puede eliminar este tour, fue desactivado porque está asociado a ${salidasCount} salida(s) programada(s).`,
			};
		}
		await super.remove(id);
		return { action: 'deleted' as const, message: 'Tour eliminado exitosamente.' };
	}
	async getPricingStats(tourId: number) { const result = await query<{ confirmed_bookings: number; confirmed_participants: number; confirmed_revenue: number }>(`select count(r.id_reserva)::int as confirmed_bookings, coalesce(sum(r.cantidad_adultos + r.cantidad_ninos), 0)::int as confirmed_participants, coalesce(sum(r.total), 0)::float8 as confirmed_revenue from ${tableName('reservas')} r join ${tableName('salidas_tour')} s on s.id_salida = r.id_salida where s.id_tour = $1 and r.estado = 'CONFIRMADA'`, [tourId]); const row = result.rows[0] ?? { confirmed_bookings: 0, confirmed_participants: 0, confirmed_revenue: 0 }; return { confirmedBookings: Number(row.confirmed_bookings), confirmedParticipants: Number(row.confirmed_participants), confirmedRevenue: Number(row.confirmed_revenue) }; }
}

export class ClientsRepository extends TableRepository<Client> implements ClientRepository {
	constructor() { super('turistas', 'id_turista'); }
	async list() {
		const result = await query<Client>(`
			select t.*,
				to_char(t.fecha_nacimiento, 'YYYY-MM-DD') as fecha_nacimiento,
				to_char(u.fecha_creacion, 'YYYY-MM-DD') as fecha_registro,
				u.id_usuario, u.nombre, u.apellido, u.correo, u.telefono, u.estado,
				coalesce(b.cantidad_reservas, 0)::int as cantidad_reservas,
				coalesce(b.gasto_total, 0)::float8 as gasto_total,
				b.ultima_reserva,
				(
					coalesce(b.cantidad_reservas, 0) = 0
					and not exists (select 1 from ${tableName('resenas_guia')} rg where rg.id_turista = t.id_turista)
					and not exists (select 1 from ${tableName('resenas_tour')} rt where rt.id_turista = t.id_turista)
					and not exists (select 1 from ${tableName('salidas_tour')} st where st.id_guia = t.id_turista)
				) as puede_eliminar
			from ${tableName('turistas')} t
			join ${tableName('usuarios')} u on u.id_usuario = t.id_turista
			left join (
				select id_turista,
					count(*)::int as cantidad_reservas,
					coalesce(sum(total) filter (where estado <> 'CANCELADA'), 0)::float8 as gasto_total,
					to_char(max(fecha_reserva), 'YYYY-MM-DD') as ultima_reserva
				from ${tableName('reservas')}
				group by id_turista
			) b on b.id_turista = t.id_turista
			order by t.id_turista asc
		`);
		return result.rows;
	}
	async get(id: number) {
		const result = await query<Client>(`
			select t.*,
				to_char(t.fecha_nacimiento, 'YYYY-MM-DD') as fecha_nacimiento,
				to_char(u.fecha_creacion, 'YYYY-MM-DD') as fecha_registro,
				u.id_usuario, u.nombre, u.apellido, u.correo, u.telefono, u.estado,
				coalesce(b.cantidad_reservas, 0)::int as cantidad_reservas,
				coalesce(b.gasto_total, 0)::float8 as gasto_total,
				b.ultima_reserva
			from ${tableName('turistas')} t
			join ${tableName('usuarios')} u on u.id_usuario = t.id_turista
			left join (
				select id_turista,
					count(*)::int as cantidad_reservas,
					coalesce(sum(total) filter (where estado <> 'CANCELADA'), 0)::float8 as gasto_total,
					to_char(max(fecha_reserva), 'YYYY-MM-DD') as ultima_reserva
				from ${tableName('reservas')}
				where id_turista = $1
				group by id_turista
			) b on b.id_turista = t.id_turista
			where t.id_turista = $1
		`, [id]);
		return rowOrFail(result.rows);
	}
	async create(input: any) {
		const turistaInput = input.turista ?? input;
		const usuarioInput = input.usuario ?? {
			nombre: input.firstName ?? input.nombre,
			apellido: input.lastName ?? input.apellido,
			correo: input.correo,
			telefono: input.telefono,
			estado: input.estado ?? 'ACTIVO',
		};
		assertAdult(turistaInput?.fecha_nacimiento, true);
		const tipoDoc = String(turistaInput?.tipo_documento ?? '').trim();
		const numDoc = String(turistaInput?.numero_documento ?? '').trim();
		if (tipoDoc && numDoc) {
			const existingDoc = await query(
				`select 1 from ${tableName('turistas')} where tipo_documento = $1 and numero_documento = $2`,
				[tipoDoc, numDoc],
			);
			if (existingDoc.rowCount) {
				throw Object.assign(new Error('Ya existe un cliente registrado con ese tipo y número de documento.'), { status: 409 });
			}
		}
		const touristRole = await query<{ id_rol: number }>(
			`select id_rol from ${tableName('roles')} where upper(trim(nombre)) in ('TURISTA', 'CLIENTE') order by id_rol limit 1`,
		);
		const rolIds = touristRole.rows[0] ? [touristRole.rows[0].id_rol] : [];
		const user = await new UsersRepository().create({
			...usuarioInput,
			cedula: numDoc || undefined,
			rol_ids: rolIds,
		});
		try {
			await super.create({ ...turistaInput, id_turista: user.id_usuario });
			return await this.get(user.id_usuario);
		} catch (error) {
			await query(`delete from ${tableName('usuario_roles')} where id_usuario = $1`, [user.id_usuario]).catch(() => {});
			await query(`delete from ${tableName('usuarios')} where id_usuario = $1`, [user.id_usuario]).catch(() => {});
			if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23505') {
				throw Object.assign(new Error('Ya existe un cliente registrado con ese documento o correo.'), { status: 409 });
			}
			throw error;
		}
	}
	async update(id: number, input: any) {
		const turistaInput = input.turista ?? {};
		const usuarioInput = input.usuario;
		if (turistaInput?.fecha_nacimiento) assertAdult(turistaInput.fecha_nacimiento, true);
		if (turistaInput?.tipo_documento && turistaInput?.numero_documento) {
			const existingDoc = await query(
				`select 1 from ${tableName('turistas')} where tipo_documento = $1 and numero_documento = $2 and id_turista <> $3`,
				[turistaInput.tipo_documento, turistaInput.numero_documento, id],
			);
			if (existingDoc.rowCount) {
				throw Object.assign(new Error('Ya existe otro cliente registrado con ese tipo y número de documento.'), { status: 409 });
			}
		}
		if (usuarioInput && Object.keys(usuarioInput).length) {
			await new UsersRepository().update(id, {
				...usuarioInput,
				...(turistaInput?.numero_documento ? { cedula: turistaInput.numero_documento } : {}),
			});
		}
		if (turistaInput && Object.keys(turistaInput).length) {
			await super.update(id, turistaInput);
		}
		return this.get(id);
	}
	async remove(id: number) {
		const assocRes = await query<{ reservas_count: number; resenas_count: number; salidas_count: number }>(
			`select
				(select count(*)::int from ${tableName('reservas')} where id_turista = $1) as reservas_count,
				(
					(select count(*)::int from ${tableName('resenas_guia')} where id_turista = $1)
					+ (select count(*)::int from ${tableName('resenas_tour')} where id_turista = $1)
				) as resenas_count,
				(select count(*)::int from ${tableName('salidas_tour')} where id_guia = $1) as salidas_count`,
			[id],
		);
		const assoc = assocRes.rows[0] ?? { reservas_count: 0, resenas_count: 0, salidas_count: 0 };
		const reasons: string[] = [];
		if (assoc.reservas_count > 0) reasons.push(`${assoc.reservas_count} reserva(s)`);
		if (assoc.resenas_count > 0) reasons.push(`${assoc.resenas_count} reseña(s)`);
		if (assoc.salidas_count > 0) reasons.push(`${assoc.salidas_count} salida(s) asignada(s)`);

		if (reasons.length > 0) {
			await query(`update ${tableName('usuarios')} set estado = 'INACTIVO' where id_usuario = $1`, [id]);
			invalidateAuthProfileCache(id);
			const record = await this.get(id);
			return {
				action: 'deactivated' as const,
				associations: reasons,
				record,
				message: `No se puede eliminar este cliente, fue desactivado porque está asociado a ${reasons.join(', ')}.`,
			};
		}

		const client = await postgres.connect();
		try {
			await client.query('begin');
			await client.query(`delete from ${tableName('turistas')} where id_turista = $1`, [id]);
			const hasOtherRoles = await client.query(
				`select 1 from ${tableName('usuario_roles')} ur
				 join ${tableName('roles')} r on r.id_rol = ur.id_rol
				 where ur.id_usuario = $1 and upper(trim(r.nombre)) not in ('TURISTA', 'CLIENTE')`,
				[id],
			);
			if (!hasOtherRoles.rowCount) {
				await client.query(`delete from ${tableName('usuario_roles')} where id_usuario = $1`, [id]);
				await client.query(`delete from ${tableName('usuarios')} where id_usuario = $1`, [id]);
			}
			await client.query('commit');
			invalidateAuthProfileCache(id);
			return { action: 'deleted' as const, message: 'Cliente eliminado exitosamente.' };
		} catch (error) {
			await client.query('rollback');
			throw error;
		} finally {
			client.release();
		}
	}
}

export class BookingsRepository extends TableRepository<Booking> implements BookingRepository {
	private static cancellationColumnEnsured = false;
	constructor() { super('reservas', 'id_reserva'); }
	private async ensureCancellationSchema() {
		if (BookingsRepository.cancellationColumnEnsured) return;
		await query(`
			alter table ${tableName('reservas')}
			add column if not exists anulada_por bigint null references ${tableName('usuarios')}(id_usuario) on delete set null
		`).catch(() => {});
		BookingsRepository.cancellationColumnEnsured = true;
	}
	private async assertNoDuplicateBooking(idTurista: number, idSalida: number, excludeBookingId?: number) {
		if (!idTurista || !idSalida) return;
		const salidaRes = await query<{ id_tour: number; fecha_salida: string; tour_nombre: string }>(
			`select s.id_tour, to_char(s.fecha_salida, 'YYYY-MM-DD') as fecha_salida, coalesce(t.nombre, '') as tour_nombre
			 from ${tableName('salidas_tour')} s
			 left join ${tableName('tours')} t on t.id_tour = s.id_tour
			 where s.id_salida = $1`,
			[idSalida],
		);
		const salida = salidaRes.rows[0];
		if (!salida) return;
		const dupRes = await query<{ id_reserva: number; codigo_reserva: string; fecha_salida: string }>(
			`select r.id_reserva, r.codigo_reserva, to_char(s.fecha_salida, 'YYYY-MM-DD') as fecha_salida
			 from ${tableName('reservas')} r
			 join ${tableName('salidas_tour')} s on s.id_salida = r.id_salida
			 where r.id_turista = $1
			   and r.estado <> 'CANCELADA'
			   and ($4::bigint is null or r.id_reserva <> $4)
			   and (
					r.id_salida = $2
					or (s.id_tour = $3 and s.fecha_salida = $5::date)
			   )
			 limit 1`,
			[idTurista, idSalida, salida.id_tour, excludeBookingId ?? null, salida.fecha_salida],
		);
		if (dupRes.rows[0]) {
			const existing = dupRes.rows[0];
			const tourLabel = salida.tour_nombre ? `"${salida.tour_nombre}"` : 'este tour';
			throw Object.assign(
				new Error(
					`Este turista ya tiene una reserva activa (${existing.codigo_reserva}) para ${tourLabel} en la fecha ${existing.fecha_salida}. No se permite duplicar la misma reserva.`,
				),
				{ status: 409 },
			);
		}
	}
	async list() {
		await this.ensureCancellationSchema();
		const result = await query<Booking>(`
			select r.*,
				r.precio_unitario::float8 as precio_unitario,
				r.descuento::float8 as descuento,
				r.subtotal::float8 as subtotal,
				r.total::float8 as total,
				to_char(r.fecha_reserva, 'YYYY-MM-DD') as fecha_reserva,
				to_char(r.fecha_cancelacion, 'YYYY-MM-DD HH24:MI') as fecha_cancelacion,
				case
					when r.anulada_por is not null then trim(coalesce(ua.nombre, '') || ' ' || coalesce(ua.apellido, ''))
					else null
				end as anulada_por_nombre,
				s.id_tour as salida_id_tour,
				trim(coalesce(u.nombre, '') || ' ' || coalesce(u.apellido, '')) as turista_nombre,
				coalesce(u.correo, '') as turista_correo,
				coalesce(u.telefono, '') as turista_telefono,
				coalesce(t.nombre, '') as salida_tour_nombre,
				to_char(s.fecha_salida, 'YYYY-MM-DD') as salida_fecha,
				to_char(s.hora_salida, 'HH24:MI') as salida_hora,
				coalesce(s.cupos_disponibles, 0)::int as salida_cupos_disponibles,
				case
					when s.id_guia is not null then trim(coalesce(ug.nombre, '') || ' ' || coalesce(ug.apellido, ''))
					else 'Sin asignar'
				end as guia_nombre,
				coalesce((
					select json_agg(json_build_object(
						'id_participante', rp.id_participante,
						'id_reserva', rp.id_reserva,
						'nombres', rp.nombres,
						'apellidos', rp.apellidos,
						'tipo_documento', rp.tipo_documento,
						'numero_documento', rp.numero_documento,
						'fecha_nacimiento', to_char(rp.fecha_nacimiento, 'YYYY-MM-DD'),
						'nacionalidad', rp.nacionalidad,
						'es_titular', rp.es_titular
					) order by rp.es_titular desc, rp.id_participante asc)
					from ${tableName('reserva_participantes')} rp
					where rp.id_reserva = r.id_reserva
				), '[]'::json) as participantes
			from ${tableName('reservas')} r
			left join ${tableName('turistas')} tu on tu.id_turista = r.id_turista
			left join ${tableName('usuarios')} u on u.id_usuario = tu.id_turista
			left join ${tableName('usuarios')} ua on ua.id_usuario = r.anulada_por
			left join ${tableName('salidas_tour')} s on s.id_salida = r.id_salida
			left join ${tableName('tours')} t on t.id_tour = s.id_tour
			left join ${tableName('guias')} g on g.id_guia = s.id_guia
			left join ${tableName('usuarios')} ug on ug.id_usuario = g.id_guia
			order by r.id_reserva asc
		`);
		return result.rows;
	}
	async get(id: number) {
		await this.ensureCancellationSchema();
		const result = await query<Booking>(`
			select r.*,
				r.precio_unitario::float8 as precio_unitario,
				r.descuento::float8 as descuento,
				r.subtotal::float8 as subtotal,
				r.total::float8 as total,
				to_char(r.fecha_reserva, 'YYYY-MM-DD') as fecha_reserva,
				to_char(r.fecha_cancelacion, 'YYYY-MM-DD HH24:MI') as fecha_cancelacion,
				case
					when r.anulada_por is not null then trim(coalesce(ua.nombre, '') || ' ' || coalesce(ua.apellido, ''))
					else null
				end as anulada_por_nombre,
				s.id_tour as salida_id_tour,
				trim(coalesce(u.nombre, '') || ' ' || coalesce(u.apellido, '')) as turista_nombre,
				coalesce(u.correo, '') as turista_correo,
				coalesce(u.telefono, '') as turista_telefono,
				coalesce(t.nombre, '') as salida_tour_nombre,
				to_char(s.fecha_salida, 'YYYY-MM-DD') as salida_fecha,
				to_char(s.hora_salida, 'HH24:MI') as salida_hora,
				coalesce(s.cupos_disponibles, 0)::int as salida_cupos_disponibles,
				case
					when s.id_guia is not null then trim(coalesce(ug.nombre, '') || ' ' || coalesce(ug.apellido, ''))
					else 'Sin asignar'
				end as guia_nombre,
				coalesce((
					select json_agg(json_build_object(
						'id_participante', rp.id_participante,
						'id_reserva', rp.id_reserva,
						'nombres', rp.nombres,
						'apellidos', rp.apellidos,
						'tipo_documento', rp.tipo_documento,
						'numero_documento', rp.numero_documento,
						'fecha_nacimiento', to_char(rp.fecha_nacimiento, 'YYYY-MM-DD'),
						'nacionalidad', rp.nacionalidad,
						'es_titular', rp.es_titular
					) order by rp.es_titular desc, rp.id_participante asc)
					from ${tableName('reserva_participantes')} rp
					where rp.id_reserva = r.id_reserva
				), '[]'::json) as participantes
			from ${tableName('reservas')} r
			left join ${tableName('turistas')} tu on tu.id_turista = r.id_turista
			left join ${tableName('usuarios')} u on u.id_usuario = tu.id_turista
			left join ${tableName('usuarios')} ua on ua.id_usuario = r.anulada_por
			left join ${tableName('salidas_tour')} s on s.id_salida = r.id_salida
			left join ${tableName('tours')} t on t.id_tour = s.id_tour
			left join ${tableName('guias')} g on g.id_guia = s.id_guia
			left join ${tableName('usuarios')} ug on ug.id_usuario = g.id_guia
			where r.id_reserva = $1
		`, [id]);
		return rowOrFail(result.rows);
	}
	private async saveParticipantes(idReserva: number, participantes: unknown) {
		if (!Array.isArray(participantes)) return;
		await query(`delete from ${tableName('reserva_participantes')} where id_reserva = $1`, [idReserva]);
		for (const p of participantes as Record<string, unknown>[]) {
			const nombres = String(p.nombres ?? '').trim();
			const apellidos = String(p.apellidos ?? '').trim();
			if (!nombres && !apellidos) continue;
			await query(
				`insert into ${tableName('reserva_participantes')}
					(id_reserva, nombres, apellidos, tipo_documento, numero_documento, fecha_nacimiento, nacionalidad, es_titular)
				 values ($1, $2, $3, $4, $5, $6, $7, $8)`,
				[
					idReserva,
					nombres || 'Participante',
					apellidos || '-',
					p.tipo_documento || null,
					p.numero_documento || null,
					p.fecha_nacimiento || null,
					p.nacionalidad || null,
					Boolean(p.es_titular),
				],
			);
		}
	}
	async create(input: any) {
		await this.ensureCancellationSchema();
		const { participantes, ...reservaInput } = input ?? {};
		if (reservaInput.estado !== 'CANCELADA') {
			await this.assertNoDuplicateBooking(Number(reservaInput.id_turista), Number(reservaInput.id_salida));
		}
		if (!reservaInput.codigo_reserva || String(reservaInput.codigo_reserva).trim() === '') {
			const seqRes = await query<{ next_num: number }>(`select coalesce(max(id_reserva), 0)::int + 1 as next_num from ${tableName('reservas')}`);
			const nextNum = seqRes.rows[0]?.next_num ?? 1;
			const year = new Date().getFullYear();
			reservaInput.codigo_reserva = `RES-${year}-${String(nextNum).padStart(4, '0')}`;
		}
		if (reservaInput.estado === 'CANCELADA' && !reservaInput.fecha_cancelacion) {
			reservaInput.fecha_cancelacion = new Date().toISOString();
		} else if (reservaInput.estado && reservaInput.estado !== 'CANCELADA') {
			reservaInput.fecha_cancelacion = null;
			reservaInput.anulada_por = null;
		}
		const created = await super.create(reservaInput);
		const idReserva = Number((created as any).id_reserva);
		if (Array.isArray(participantes)) {
			await this.saveParticipantes(idReserva, participantes);
		}
		return this.get(idReserva);
	}
	async update(id: number, input: any) {
		await this.ensureCancellationSchema();
		const { participantes, ...reservaInput } = input ?? {};
		const current = (await this.get(id)) as unknown as Record<string, unknown>;
		const nextEstado = reservaInput.estado ?? current.estado;
		const nextTurista = Number(reservaInput.id_turista ?? current.id_turista);
		const nextSalida = Number(reservaInput.id_salida ?? current.id_salida);
		if (nextEstado !== 'CANCELADA') {
			await this.assertNoDuplicateBooking(nextTurista, nextSalida, id);
		}
		if (reservaInput.estado === 'CANCELADA') {
			if (!reservaInput.fecha_cancelacion) {
				reservaInput.fecha_cancelacion = new Date().toISOString();
			}
		} else if (reservaInput.estado && reservaInput.estado !== 'CANCELADA') {
			reservaInput.fecha_cancelacion = null;
			reservaInput.anulada_por = null;
		}
		if (Object.keys(reservaInput).length) {
			await super.update(id, reservaInput);
		}
		if (Array.isArray(participantes)) {
			await this.saveParticipantes(id, participantes);
		}
		return this.get(id);
	}
	async cancel(id: number, actorUserId?: number | null, motivo?: string | null) {
		await this.ensureCancellationSchema();
		const current = (await this.get(id)) as unknown as Record<string, unknown>;
		if (current.estado === 'CANCELADA') {
			return {
				action: 'deactivated' as const,
				record: current,
				message: `La reserva ${current.codigo_reserva ?? `#${id}`} ya se encontraba anulada.`,
			};
		}
		const motivoLimpio = typeof motivo === 'string' && motivo.trim()
			? motivo.trim()
			: 'Anulada desde el sistema';
		await query(
			`update ${tableName('reservas')}
			 set estado = 'CANCELADA',
			     fecha_cancelacion = current_timestamp,
			     anulada_por = coalesce($2, anulada_por),
			     motivo_cancelacion = $3
			 where id_reserva = $1`,
			[id, actorUserId ?? null, motivoLimpio],
		);
		const record = await this.get(id);
		return {
			action: 'deactivated' as const,
			record,
			message: `La reserva ${(record as any).codigo_reserva ?? `#${id}`} fue anulada correctamente (las reservas no se eliminan físicamente).`,
		};
	}
	async remove(id: number) {
		return this.cancel(id, null, 'Anulada desde el sistema');
	}
}
export class GuidesRepository extends TableRepository<Record<string, unknown>> implements GuideRepository {
	constructor() { super('guias', 'id_guia'); }
	async list() {
		const result = await query<Record<string, unknown>>(
			`select g.*,
				to_char(g.fecha_nacimiento, 'YYYY-MM-DD') as fecha_nacimiento,
				u.nombre as "firstName", u.apellido as "lastName", u.correo, u.telefono, u.estado,
				coalesce((
					select json_agg(json_build_object('id_idioma', gi.id_idioma, 'nivel', gi.nivel) order by gi.id_idioma)
					from ${tableName('guia_idiomas')} gi where gi.id_guia = g.id_guia
				), '[]'::json) as idiomas,
				coalesce((
					select json_agg(json_build_object(
						'id_certificacion', gc.id_certificacion,
						'fecha_obtencion', to_char(gc.fecha_obtencion, 'YYYY-MM-DD'),
						'fecha_vencimiento', to_char(gc.fecha_vencimiento, 'YYYY-MM-DD'),
						'numero_certificado', gc.numero_certificado
					) order by gc.id_certificacion)
					from ${tableName('guia_certificaciones')} gc where gc.id_guia = g.id_guia
				), '[]'::json) as certificaciones_puente,
				coalesce((select count(*)::int from ${tableName('salidas_tour')} st where st.id_guia = g.id_guia), 0) as "toursCount",
				coalesce((select round(avg(rg.calificacion)::numeric, 1)::float8 from ${tableName('resenas_guia')} rg where rg.id_guia = g.id_guia), 4.8) as rating,
				to_char(g.fecha_registro, 'YYYY-MM-DD') as "joinedAt",
				(
					not exists (select 1 from ${tableName('salidas_tour')} st where st.id_guia = g.id_guia)
					and not exists (select 1 from ${tableName('resenas_guia')} rg where rg.id_guia = g.id_guia)
					and not exists (select 1 from ${tableName('reservas')} r where r.id_turista = g.id_guia)
					and not exists (select 1 from ${tableName('salida_novedades')} sn where sn.id_guia = g.id_guia)
				) as puede_eliminar
			 from ${tableName('guias')} g
			 join ${tableName('usuarios')} u on u.id_usuario = g.id_guia
			 order by g.id_guia asc`,
		);
		return result.rows;
	}
	async get(id: number) {
		const result = await query<Record<string, unknown>>(
			`select g.*,
				to_char(g.fecha_nacimiento, 'YYYY-MM-DD') as fecha_nacimiento,
				u.nombre as "firstName", u.apellido as "lastName", u.correo, u.telefono, u.estado,
				coalesce((
					select json_agg(json_build_object('id_idioma', gi.id_idioma, 'nivel', gi.nivel) order by gi.id_idioma)
					from ${tableName('guia_idiomas')} gi where gi.id_guia = g.id_guia
				), '[]'::json) as idiomas,
				coalesce((
					select json_agg(json_build_object(
						'id_certificacion', gc.id_certificacion,
						'fecha_obtencion', to_char(gc.fecha_obtencion, 'YYYY-MM-DD'),
						'fecha_vencimiento', to_char(gc.fecha_vencimiento, 'YYYY-MM-DD'),
						'numero_certificado', gc.numero_certificado
					) order by gc.id_certificacion)
					from ${tableName('guia_certificaciones')} gc where gc.id_guia = g.id_guia
				), '[]'::json) as certificaciones_puente,
				coalesce((select count(*)::int from ${tableName('salidas_tour')} st where st.id_guia = g.id_guia), 0) as "toursCount",
				coalesce((select round(avg(rg.calificacion)::numeric, 1)::float8 from ${tableName('resenas_guia')} rg where rg.id_guia = g.id_guia), 4.8) as rating,
				to_char(g.fecha_registro, 'YYYY-MM-DD') as "joinedAt"
			 from ${tableName('guias')} g
			 join ${tableName('usuarios')} u on u.id_usuario = g.id_guia
			 where g.id_guia = $1`,
			[id],
		);
		return rowOrFail(result.rows);
	}
	async create(input: Record<string, unknown>) {
		const client = await postgres.connect();
		try {
			assertAdult(input.fecha_nacimiento);
			await client.query('begin');
			const email = String(input.correo ?? '').trim().toLowerCase();
			let guideRole = await client.query<{ id_rol: number }>(
				`select id_rol from ${tableName('roles')}
				 where upper(translate(trim(nombre), 'áéíóúÁÉÍÓÚüÜ', 'aeiouAEIOUuU')) in ('GUIA', 'GUIDE')
				 order by id_rol
				 limit 1`,
			);
			if (!guideRole.rows[0]) {
				await client.query(
					`insert into ${tableName('roles')} (nombre, descripcion)
					 values ('GUIA', 'Rol para guías turísticos')
					 on conflict (nombre) do nothing`,
				);
				guideRole = await client.query<{ id_rol: number }>(
					`select id_rol from ${tableName('roles')}
					 where upper(translate(trim(nombre), 'áéíóúÁÉÍÓÚüÜ', 'aeiouAEIOUuU')) in ('GUIA', 'GUIDE')
					 order by id_rol
					 limit 1`,
				);
			}
			if (!guideRole.rows[0]) throw new Error('No se pudo crear ni localizar el rol GUIA.');

			const existingUser = await client.query<{
				id_usuario: number;
				es_guia: boolean;
				sin_roles: boolean;
				nombre_coincide: boolean;
				es_turista: boolean;
			}>(
				`select u.id_usuario,
					coalesce(bool_or(upper(translate(trim(r.nombre), 'áéíóúÁÉÍÓÚüÜ', 'aeiouAEIOUuU')) in ('GUIA', 'GUIDE')), false) as es_guia,
					count(r.id_rol) = 0 as sin_roles,
					lower(trim(u.nombre)) = lower(trim($2)) and lower(trim(u.apellido)) = lower(trim($3)) as nombre_coincide,
					exists (select 1 from ${tableName('turistas')} t where t.id_turista = u.id_usuario) as es_turista
				 from ${tableName('usuarios')} u
				 left join ${tableName('usuario_roles')} ur on ur.id_usuario = u.id_usuario
				 left join ${tableName('roles')} r on r.id_rol = ur.id_rol
				 where u.correo = $1
				 group by u.id_usuario`,
				[email, input.firstName, input.lastName],
			);
			let userId = existingUser.rows[0]?.id_usuario;
			const existingUserProfile = existingUser.rows[0];
			const canRecoverIncompleteUser = existingUserProfile?.sin_roles
				&& existingUserProfile.nombre_coincide
				&& !existingUserProfile.es_turista;
			if (userId && !existingUserProfile?.es_guia && !canRecoverIncompleteUser) {
				throw Object.assign(new Error('Ya existe un usuario registrado con ese correo.'), { status: 409 });
			}

			if (userId) {
				const existingGuideProfile = await client.query<Record<string, unknown>>(
					`select * from ${tableName('guias')} where id_guia = $1`,
					[userId],
				);
				if (existingGuideProfile.rows[0]) {
					const guide = existingGuideProfile.rows[0];
					if (guide.tipo_documento !== input.tipo_documento || guide.numero_documento !== input.numero_documento) {
						throw Object.assign(new Error('Ya existe un guía registrado con este correo y con otros datos de identificación.'), { status: 409 });
					}
					await client.query('commit');
					return this.get(userId);
				}
			}

			const existingGuide = await client.query(
				`select 1 from ${tableName('guias')} where tipo_documento = $1 and numero_documento = $2`,
				[input.tipo_documento, input.numero_documento],
			);
			if (existingGuide.rowCount) {
				throw Object.assign(new Error('Ya existe un guía registrado con ese tipo y número de documento.'), { status: 409 });
			}

			const rawPassword = typeof input.password === 'string' && input.password.trim().length > 0
				? input.password.trim()
				: null;

			if (!userId) {
				const passwordHash = await hashPassword(rawPassword ?? crypto.randomBytes(24).toString('hex'));
				const userResult = await client.query<{ id_usuario: number }>(
					`insert into ${tableName('usuarios')} (nombre, apellido, correo, telefono, estado, password_hash)
					 values ($1, $2, $3, $4, $5, $6)
					 returning id_usuario`,
					[input.firstName, input.lastName, email, input.telefono ?? null, input.estado ?? 'ACTIVO', passwordHash],
				);
				userId = userResult.rows[0]?.id_usuario;
				if (!userId) throw new Error('No se pudo crear el usuario del guía.');
			} else if (rawPassword) {
				const passwordHash = await hashPassword(rawPassword);
				await client.query(
					`update ${tableName('usuarios')} set password_hash = $1 where id_usuario = $2`,
					[passwordHash, userId],
				);
			}
			if (!existingUserProfile?.es_guia) {
				await client.query(
					`insert into ${tableName('usuario_roles')} (id_usuario, id_rol) values ($1, $2)`,
					[userId, guideRole.rows[0].id_rol],
				);
			}

			const guideFields = ['tipo_documento', 'numero_documento', 'fecha_nacimiento', 'genero', 'nacionalidad', 'pais_residencia', 'ciudad_residencia', 'direccion', 'especialidad', 'experiencia_anios', 'certificaciones', 'foto_url', 'disponibilidad', 'activo', 'biografia', 'estado_aprobacion'];
			const guideInput = Object.fromEntries(guideFields
				.filter((field) => input[field] !== undefined)
				.map((field) => [field, input[field] === '' ? null : input[field]]));
			if (guideInput.estado_aprobacion === undefined) {
				guideInput.estado_aprobacion = 'APROBADO';
			}
			const entries = Object.entries({ id_guia: userId, ...guideInput });
			const guideResult = await client.query<Record<string, unknown>>(
				`insert into ${tableName('guias')} (${entries.map(([key]) => identifier(key)).join(', ')})
				 values (${entries.map((_, index) => `$${index + 1}`).join(', ')})
				 returning *`,
				entries.map(([, value]) => value),
			);
			if (!guideResult.rows[0]) throw new Error('No se pudo crear el perfil del guía.');

			for (const language of Array.isArray(input.idiomas) ? input.idiomas as Record<string, unknown>[] : []) {
				const languageId = Number(language.id_idioma);
				if (!Number.isSafeInteger(languageId) || languageId <= 0 || !language.nivel) continue;
				await client.query(
					`insert into ${tableName('guia_idiomas')} (id_guia, id_idioma, nivel)
					 values ($1, $2, $3)
					 on conflict (id_guia, id_idioma) do update set nivel = excluded.nivel`,
					[userId, languageId, language.nivel],
				);
			}
			for (const certification of Array.isArray(input.certificaciones_puente) ? input.certificaciones_puente as Record<string, unknown>[] : []) {
				const certificationId = Number(certification.id_certificacion);
				if (!Number.isSafeInteger(certificationId) || certificationId <= 0) continue;
				await client.query(
					`insert into ${tableName('guia_certificaciones')}
						(id_guia, id_certificacion, fecha_obtencion, fecha_vencimiento, numero_certificado)
					 values ($1, $2, $3, $4, $5)
					 on conflict (id_guia, id_certificacion) do update set
						fecha_obtencion = excluded.fecha_obtencion,
						fecha_vencimiento = excluded.fecha_vencimiento,
						numero_certificado = excluded.numero_certificado`,
					[userId, certificationId, certification.fecha_obtencion || null, certification.fecha_vencimiento || null, certification.numero_certificado || null],
				);
			}

			await client.query('commit');
			return this.get(userId);
		} catch (error) {
			await client.query('rollback');
			if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23505') {
				throw Object.assign(new Error('El correo o documento ya está registrado.'), { status: 409 });
			}
			throw error;
		} finally {
			client.release();
		}
	}
	async update(id: number, input: Record<string, unknown>) {
		const client = await postgres.connect();
		try {
			await client.query('begin');
			const userFields: Record<string, unknown> = { nombre: input.firstName, apellido: input.lastName, correo: input.correo, telefono: input.telefono, estado: input.estado };
			if (typeof input.password === 'string' && input.password.trim().length > 0) {
				userFields.password_hash = await hashPassword(input.password.trim());
			}
			const userInput = Object.fromEntries(Object.entries(userFields).filter(([, value]) => value !== undefined));
			if (Object.keys(userInput).length) {
				const entries = Object.entries(userInput);
				const assignments = entries.map(([field], index) => `${identifier(field)} = $${index + 1}`).join(', ');
				await client.query(
					`update ${tableName('usuarios')} set ${assignments} where id_usuario = $${entries.length + 1}`,
					[...entries.map(([, value]) => value), id],
				);
			}

			const guideFields = ['tipo_documento', 'numero_documento', 'fecha_nacimiento', 'genero', 'nacionalidad', 'pais_residencia', 'ciudad_residencia', 'direccion', 'especialidad', 'experiencia_anios', 'certificaciones', 'foto_url', 'disponibilidad', 'activo', 'biografia', 'estado_aprobacion'];
			const guideInput = Object.fromEntries(guideFields
				.filter((field) => input[field] !== undefined)
				.map((field) => [field, input[field] === '' ? null : input[field]]));
			if (guideInput.estado_aprobacion === undefined) {
				guideInput.estado_aprobacion = 'APROBADO';
			}
			const entries = Object.entries(guideInput);
			if (entries.length) {
				const assignments = entries.map(([field], index) => `${identifier(field)} = $${index + 1}`).join(', ');
				await client.query(
					`update ${tableName('guias')} set ${assignments} where id_guia = $${entries.length + 1}`,
					[...entries.map(([, value]) => value), id],
				);
			}

			if (Array.isArray(input.idiomas)) {
				await client.query(`delete from ${tableName('guia_idiomas')} where id_guia = $1`, [id]);
				for (const language of input.idiomas as Record<string, unknown>[]) {
					const languageId = Number(language.id_idioma);
					if (!Number.isSafeInteger(languageId) || languageId <= 0 || !language.nivel) continue;
					await client.query(
						`insert into ${tableName('guia_idiomas')} (id_guia, id_idioma, nivel) values ($1, $2, $3)`,
						[id, languageId, language.nivel],
					);
				}
			}
			if (Array.isArray(input.certificaciones_puente)) {
				await client.query(`delete from ${tableName('guia_certificaciones')} where id_guia = $1`, [id]);
				for (const certification of input.certificaciones_puente as Record<string, unknown>[]) {
					const certificationId = Number(certification.id_certificacion);
					if (!Number.isSafeInteger(certificationId) || certificationId <= 0) continue;
					await client.query(
						`insert into ${tableName('guia_certificaciones')}
							(id_guia, id_certificacion, fecha_obtencion, fecha_vencimiento, numero_certificado)
						 values ($1, $2, $3, $4, $5)`,
						[id, certificationId, certification.fecha_obtencion || null, certification.fecha_vencimiento || null, certification.numero_certificado || null],
					);
				}
			}

			await client.query('commit');
			invalidateAuthProfileCache(id);
			return this.get(id);
		} catch (error) {
			await client.query('rollback');
			throw error;
		} finally {
			client.release();
		}
	}
	async remove(id: number) {
		const assocRes = await query<{ salidas_count: number; resenas_count: number; novedades_count: number; reservas_count: number }>(
			`select
				(select count(*)::int from ${tableName('salidas_tour')} where id_guia = $1) as salidas_count,
				(select count(*)::int from ${tableName('resenas_guia')} where id_guia = $1) as resenas_count,
				coalesce((select count(*)::int from ${tableName('salida_novedades')} where id_guia = $1), 0) as novedades_count,
				(select count(*)::int from ${tableName('reservas')} where id_turista = $1) as reservas_count`,
			[id],
		).catch(async () =>
			query<{ salidas_count: number; resenas_count: number; novedades_count: number; reservas_count: number }>(
				`select
					(select count(*)::int from ${tableName('salidas_tour')} where id_guia = $1) as salidas_count,
					(select count(*)::int from ${tableName('resenas_guia')} where id_guia = $1) as resenas_count,
					0::int as novedades_count,
					(select count(*)::int from ${tableName('reservas')} where id_turista = $1) as reservas_count`,
				[id],
			),
		);
		const assoc = assocRes.rows[0] ?? { salidas_count: 0, resenas_count: 0, novedades_count: 0, reservas_count: 0 };
		const reasons: string[] = [];
		if (assoc.salidas_count > 0) reasons.push(`${assoc.salidas_count} salida(s) asignada(s)`);
		if (assoc.reservas_count > 0) reasons.push(`${assoc.reservas_count} reserva(s)`);
		if (assoc.resenas_count > 0) reasons.push(`${assoc.resenas_count} reseña(s)`);
		if (assoc.novedades_count > 0) reasons.push(`${assoc.novedades_count} novedad(es)`);

		if (reasons.length > 0) {
			await query(`update ${tableName('guias')} set activo = false, disponibilidad = false where id_guia = $1`, [id]);
			await query(`update ${tableName('usuarios')} set estado = 'INACTIVO' where id_usuario = $1`, [id]);
			invalidateAuthProfileCache(id);
			const record = await this.get(id);
			return {
				action: 'deactivated' as const,
				associations: reasons,
				record,
				message: `No se puede eliminar este guía, fue desactivado porque está asociado a ${reasons.join(', ')}.`,
			};
		}

		const client = await postgres.connect();
		try {
			await client.query('begin');
			await client.query(`delete from ${tableName('guia_idiomas')} where id_guia = $1`, [id]);
			await client.query(`delete from ${tableName('guia_certificaciones')} where id_guia = $1`, [id]);
			await client.query(`delete from ${tableName('guias')} where id_guia = $1`, [id]);
			const hasOtherRoles = await client.query(
				`select 1 from ${tableName('usuario_roles')} ur
				 join ${tableName('roles')} r on r.id_rol = ur.id_rol
				 where ur.id_usuario = $1 and upper(translate(trim(r.nombre), 'áéíóúÁÉÍÓÚüÜ', 'aeiouAEIOUuU')) not in ('GUIA', 'GUIDE')`,
				[id],
			);
			if (!hasOtherRoles.rowCount) {
				await client.query(`delete from ${tableName('turistas')} where id_turista = $1`, [id]);
				await client.query(`delete from ${tableName('usuario_roles')} where id_usuario = $1`, [id]);
				await client.query(`delete from ${tableName('usuarios')} where id_usuario = $1`, [id]);
			}
			await client.query('commit');
			invalidateAuthProfileCache(id);
			return { action: 'deleted' as const, message: 'Guía eliminado exitosamente.' };
		} catch (error) {
			await client.query('rollback');
			throw error;
		} finally {
			client.release();
		}
	}
}
export class SettingsRepository {
	async get(userId: number, includeSystem = false) {
		const profile = rowOrFail(
			(await query(`select nombre, apellido, correo, telefono, cargo, departamento from ${tableName('usuarios')} where id_usuario = $1`, [userId])).rows,
		);
		const avatarRow = (await query<{ valor: string }>(`select valor from ${tableName('ajustes_sistema')} where clave = $1`, [`avatar_usuario_${userId}`])).rows[0];
		const preferences = (await query(`select * from ${tableName('preferencias_usuario')} where id_usuario = $1`, [userId])).rows[0] ?? {};
		let billing: Record<string, unknown> = {};
		let integrations: Record<string, unknown> = {};
		if (includeSystem) {
			const sysRows = (await query<{ clave: string; valor: string; tipo: string }>(`select clave, valor, tipo from ${tableName('ajustes_sistema')}`)).rows;
			const sysMap: Record<string, unknown> = {};
			for (const r of sysRows) {
				if (r.tipo === 'bool') sysMap[r.clave] = r.valor === 'true';
				else if (r.tipo === 'number') sysMap[r.clave] = Number(r.valor) || 0;
				else sysMap[r.clave] = r.valor ?? '';
			}
			billing = {
				...(sysMap.factura_empresa ? { factura_empresa: sysMap.factura_empresa } : {}),
				...(sysMap.factura_nit ? { factura_nit: sysMap.factura_nit } : {}),
				...(sysMap.factura_direccion ? { factura_direccion: sysMap.factura_direccion } : {}),
				...(sysMap.factura_ciudad ? { factura_ciudad: sysMap.factura_ciudad } : {}),
				...(sysMap.factura_pais ? { factura_pais: sysMap.factura_pais } : {}),
				...(sysMap.factura_email ? { factura_email: sysMap.factura_email } : {}),
			};
			integrations = {
				stripe_enabled: Boolean(sysMap.stripe_enabled),
				has_stripe_api_key: Boolean(sysMap.stripe_api_key),
				whatsapp_habilitado: Boolean(sysMap.whatsapp_habilitado),
				...(sysMap.whatsapp_numero ? { whatsapp_numero: sysMap.whatsapp_numero } : {}),
				...(sysMap.google_analytics_id ? { google_analytics_id: sysMap.google_analytics_id } : {}),
				...(sysMap.smtp_host ? { smtp_host: sysMap.smtp_host } : {}),
				...(sysMap.smtp_port ? { smtp_port: sysMap.smtp_port } : {}),
				...(sysMap.smtp_usuario ? { smtp_usuario: sysMap.smtp_usuario } : {}),
				has_smtp_password: Boolean(sysMap.smtp_password),
				smtp_tls: sysMap.smtp_tls !== undefined ? Boolean(sysMap.smtp_tls) : true,
			};
		}
		return {
			profile: {
				...profile,
				fullName: [profile.nombre, profile.apellido].filter(Boolean).join(' '),
				email: profile.correo,
				phone: profile.telefono,
				foto_url: avatarRow?.valor ?? '',
			},
			preferences,
			...(includeSystem ? { billing, integrations } : {}),
		};
	}
	async save(userId: number, section: string, input: Record<string, unknown>) {
		if (section === 'profile') {
			const fullName = String(input.fullName ?? '').trim();
			const parts = fullName.split(/\s+/).filter(Boolean);
			const nombre = parts[0] ?? input.nombre;
			const apellido = parts.length > 1 ? parts.slice(1).join(' ') : (input.apellido ?? '');
			const updatePayload: Record<string, unknown> = {
				...(nombre ? { nombre } : {}),
				...(apellido ? { apellido } : {}),
				...(input.email ? { correo: String(input.email).trim().toLowerCase() } : {}),
				...(input.phone !== undefined ? { telefono: input.phone } : {}),
				...(input.cargo !== undefined ? { cargo: input.cargo } : {}),
				...(input.departamento !== undefined ? { departamento: input.departamento } : {}),
			};
			if (input.foto_url !== undefined) {
				await query(
					`insert into ${tableName('ajustes_sistema')} (clave, valor, tipo, actualizado)
					 values ($1, $2, 'string', current_timestamp)
					 on conflict (clave) do update set valor = excluded.valor, actualizado = current_timestamp`,
					[`avatar_usuario_${userId}`, String(input.foto_url ?? '')],
				);
			}
			const updatedUser = await new UsersRepository().update(userId, updatePayload);
			return { ...updatedUser, foto_url: input.foto_url ?? '' };
		}
		if (['notifications', 'security', 'preferences'].includes(section)) {
			if (section === 'security' && typeof input.newPassword === 'string' && input.newPassword.trim().length >= 8) {
				const passwordHash = await hashPassword(input.newPassword.trim());
				await query(`update ${tableName('usuarios')} set password_hash = $1 where id_usuario = $2`, [passwordHash, userId]);
			}
			const prefPayload: Record<string, unknown> = { ...input };
			if (prefPayload.pestana_default !== undefined) {
				prefPayload['pestaña_default'] = prefPayload.pestana_default;
				delete prefPayload.pestana_default;
			}
			delete prefPayload.currentPassword;
			delete prefPayload.newPassword;
			delete prefPayload.confirmPassword;
			const allowedCols = [
				'notif_email_reservas', 'notif_email_pagos', 'notif_email_usuarios',
				'notif_push_all', 'notif_push_urgente', 'notif_push_pagos',
				'fa_activado', 'session_timeout_min', 'alert_sesiones_nuevas',
				'idioma', 'moneda', 'zona_horaria', 'formato_fecha', 'pestaña_default', 'vista_compacta',
			];
			const entries = Object.entries(prefPayload).filter(([k, v]) => allowedCols.includes(k) && v !== undefined);
			await query(
				`insert into ${tableName('preferencias_usuario')} (id_usuario) values ($1) on conflict (id_usuario) do nothing`,
				[userId],
			);
			if (entries.length) {
				const assignments = entries.map(([col], idx) => `${identifier(col)} = $${idx + 1}`).join(', ');
				await query(
					`update ${tableName('preferencias_usuario')} set ${assignments} where id_usuario = $${entries.length + 1}`,
					[...entries.map(([, val]) => val), userId],
				);
			}
			return (await query(`select * from ${tableName('preferencias_usuario')} where id_usuario = $1`, [userId])).rows[0] ?? {};
		}
		if (['billing', 'integrations'].includes(section)) {
			for (const [key, val] of Object.entries(input)) {
				if (val === undefined) continue;
				const tipo = typeof val === 'boolean' ? 'bool' : typeof val === 'number' ? 'number' : (key.includes('key') || key.includes('password') ? 'secret' : 'string');
				await query(
					`insert into ${tableName('ajustes_sistema')} (clave, valor, tipo, actualizado)
					 values ($1, $2, $3, current_timestamp)
					 on conflict (clave) do update set valor = excluded.valor, tipo = excluded.tipo, actualizado = current_timestamp`,
					[key, String(val ?? ''), tipo],
				);
			}
			return { ok: true };
		}
		throw new Error('Sección de configuración no válida');
	}
}
export class ReportsRepository implements ReportRepository {
	async kpis() {
		const result = await query<{
			usuarios: number;
			tours: number;
			turistas: number;
			guias: number;
			reservas: number;
			ventas: number;
			tours_activos: number;
			ingresos: number;
		}>(`
			select
				(select count(*)::int from ${tableName('usuarios')}) as usuarios,
				(select count(*)::int from ${tableName('tours')}) as tours,
				(select count(*)::int from ${tableName('turistas')}) as turistas,
				(select count(*)::int from ${tableName('guias')} where activo = true) as guias,
				(select count(*)::int from ${tableName('reservas')}) as reservas,
				(select count(*)::int from ${tableName('ventas')}) as ventas,
				(select count(*)::int from ${tableName('tours')} where estado = 'ACTIVO') as tours_activos,
				coalesce((select sum(total)::numeric from ${tableName('ventas')}), 0)::float8 as ingresos
		`);
		const row = result.rows[0] ?? { usuarios: 0, tours: 0, turistas: 0, guias: 0, reservas: 0, ventas: 0, tours_activos: 0, ingresos: 0 };
		return {
			usuarios: Number(row.usuarios),
			tours: Number(row.tours),
			turistas: Number(row.turistas),
			clientes: Number(row.turistas),
			guias: Number(row.guias),
			reservas: Number(row.reservas),
			ventas: Number(row.ventas),
			tours_activos: Number(row.tours_activos),
			ingresos: Number(row.ingresos),
		};
	}
	async sales() {
		return (await query(`
			select v.*,
				v.total::float8 as total,
				to_char(v.fecha_venta, 'YYYY-MM-DD') as fecha_venta
			from ${tableName('ventas')} v
			order by v.fecha_venta asc
		`)).rows;
	}
	async topTours() {
		return (await query(`
			select r.*,
				r.total::float8 as total,
				s.id_tour,
				t.nombre as tour_nombre,
				json_build_object(
					'id_tour', s.id_tour,
					'tours', json_build_object('nombre', t.nombre)
				) as salidas_tour
			from ${tableName('reservas')} r
			join ${tableName('salidas_tour')} s on s.id_salida = r.id_salida
			join ${tableName('tours')} t on t.id_tour = s.id_tour
			order by r.total desc
		`)).rows;
	}
}

export type PostgresRepositorySet = { users: UsersRepository; guides: GuidesRepository; roles: RolesRepository; tours: ToursRepository; tourCategories: TourCategoriesRepository; tourDepartures: TourDeparturesRepository; sales: SalesRepository; payments: PaymentsRepository; paymentReceipts: PaymentReceiptsRepository; paymentMethods: PaymentMethodsRepository; permissions: PermissionsRepository; clients: ClientsRepository; bookings: BookingsRepository; reports: ReportsRepository; languages: LanguagesRepository; settings: SettingsRepository };
export const createPostgresRepositories = (): PostgresRepositorySet => ({ users: new UsersRepository(), guides: new GuidesRepository(), roles: new RolesRepository(), tours: new ToursRepository(), tourCategories: new TourCategoriesRepository(), tourDepartures: new TourDeparturesRepository(), sales: new SalesRepository(), payments: new PaymentsRepository(), paymentReceipts: new PaymentReceiptsRepository(), paymentMethods: new PaymentMethodsRepository(), permissions: new PermissionsRepository(), clients: new ClientsRepository(), bookings: new BookingsRepository(), reports: new ReportsRepository(), languages: new LanguagesRepository(), settings: new SettingsRepository() });
