import { query } from '../datasources/postgres.js';
import { verifyPassword } from './passwords.js';

export type CanonicalRole = 'ADMINISTRADOR' | 'GUIA' | 'TURISTA' | string;

export interface SystemPermissionDef {
	codigo: string;
	modulo: string;
	moduloLabel: string;
	accion: string;
	descripcion: string;
	aliases: string[];
}

export const SYSTEM_PERMISSIONS_CATALOG: SystemPermissionDef[] = [
	// 1. DASHBOARD Y REPORTES
	{
		codigo: 'dashboard.read',
		modulo: 'dashboard',
		moduloLabel: 'Dashboard y Reportes',
		accion: 'Consultar',
		descripcion: 'Consultar indicadores y panel principal',
		aliases: ['reportes:consultar', 'VER_REPORTES', 'reports.view'],
	},
	{
		codigo: 'reports.export',
		modulo: 'dashboard',
		moduloLabel: 'Dashboard y Reportes',
		accion: 'Exportar',
		descripcion: 'Exportar reportes y estadísticas',
		aliases: ['reportes:exportar'],
	},

	// 2. ROLES Y PERMISOS
	{
		codigo: 'roles.read',
		modulo: 'roles',
		moduloLabel: 'Roles y Permisos',
		accion: 'Consultar',
		descripcion: 'Consultar roles y matriz de permisos',
		aliases: ['roles:consultar', 'roles.view'],
	},
	{
		codigo: 'roles.create',
		modulo: 'roles',
		moduloLabel: 'Roles y Permisos',
		accion: 'Crear',
		descripcion: 'Crear nuevos roles personalizados',
		aliases: ['roles:administrar', 'GESTIONAR_ROLES'],
	},
	{
		codigo: 'roles.update',
		modulo: 'roles',
		moduloLabel: 'Roles y Permisos',
		accion: 'Editar',
		descripcion: 'Editar roles y asignar permisos',
		aliases: ['roles:administrar', 'GESTIONAR_ROLES', 'roles.edit'],
	},
	{
		codigo: 'roles.delete',
		modulo: 'roles',
		moduloLabel: 'Roles y Permisos',
		accion: 'Eliminar',
		descripcion: 'Eliminar o desactivar roles',
		aliases: ['roles:administrar', 'GESTIONAR_ROLES'],
	},

	// 3. USUARIOS
	{
		codigo: 'users.read',
		modulo: 'users',
		moduloLabel: 'Usuarios',
		accion: 'Consultar',
		descripcion: 'Consultar listado y detalle de usuarios',
		aliases: ['usuarios:consultar', 'GESTIONAR_USUARIOS', 'users.view'],
	},
	{
		codigo: 'users.create',
		modulo: 'users',
		moduloLabel: 'Usuarios',
		accion: 'Crear',
		descripcion: 'Crear nuevos usuarios del sistema',
		aliases: ['usuarios:crear', 'GESTIONAR_USUARIOS'],
	},
	{
		codigo: 'users.update',
		modulo: 'users',
		moduloLabel: 'Usuarios',
		accion: 'Editar',
		descripcion: 'Editar datos y rol de usuarios',
		aliases: ['usuarios:editar', 'GESTIONAR_USUARIOS', 'users.edit'],
	},
	{
		codigo: 'users.deactivate',
		modulo: 'users',
		moduloLabel: 'Usuarios',
		accion: 'Desactivar / Eliminar',
		descripcion: 'Activar, desactivar o eliminar usuarios',
		aliases: ['usuarios:eliminar', 'usuarios:editar', 'GESTIONAR_USUARIOS', 'users.delete'],
	},

	// 4. GUÍAS TURÍSTICOS
	{
		codigo: 'guides.read',
		modulo: 'guides',
		moduloLabel: 'Guías Turísticos',
		accion: 'Consultar',
		descripcion: 'Consultar guías turísticos y su disponibilidad',
		aliases: ['guias:consultar', 'guias:administrar', 'GESTIONAR_GUIAS'],
	},
	{
		codigo: 'guides.create',
		modulo: 'guides',
		moduloLabel: 'Guías Turísticos',
		accion: 'Crear',
		descripcion: 'Registrar nuevos guías turísticos',
		aliases: ['guias:administrar', 'GESTIONAR_GUIAS'],
	},
	{
		codigo: 'guides.update',
		modulo: 'guides',
		moduloLabel: 'Guías Turísticos',
		accion: 'Editar',
		descripcion: 'Editar información, idiomas y certificaciones de guías',
		aliases: ['guias:administrar', 'GESTIONAR_GUIAS'],
	},
	{
		codigo: 'guides.approve',
		modulo: 'guides',
		moduloLabel: 'Guías Turísticos',
		accion: 'Aprobar / Desactivar',
		descripcion: 'Aprobar solicitudes de guías, activar, desactivar o eliminar',
		aliases: ['guias:aprobar', 'guias:administrar', 'GESTIONAR_GUIAS'],
	},

	// 5. CATEGORÍAS DE TOURS
	{
		codigo: 'categories.read',
		modulo: 'categories',
		moduloLabel: 'Categorías de Tours',
		accion: 'Consultar',
		descripcion: 'Consultar categorías de tours',
		aliases: ['categorias:consultar', 'categorias:administrar', 'GESTIONAR_CATEGORIAS'],
	},
	{
		codigo: 'categories.create',
		modulo: 'categories',
		moduloLabel: 'Categorías de Tours',
		accion: 'Crear',
		descripcion: 'Crear nuevas categorías de tours',
		aliases: ['categorias:administrar', 'GESTIONAR_CATEGORIAS'],
	},
	{
		codigo: 'categories.update',
		modulo: 'categories',
		moduloLabel: 'Categorías de Tours',
		accion: 'Editar',
		descripcion: 'Editar categorías de tours',
		aliases: ['categorias:administrar', 'GESTIONAR_CATEGORIAS'],
	},
	{
		codigo: 'categories.delete',
		modulo: 'categories',
		moduloLabel: 'Categorías de Tours',
		accion: 'Eliminar',
		descripcion: 'Eliminar o desactivar categorías de tours',
		aliases: ['categorias:administrar', 'GESTIONAR_CATEGORIAS'],
	},

	// 6. TOURS
	{
		codigo: 'tours.read',
		modulo: 'tours',
		moduloLabel: 'Tours',
		accion: 'Consultar',
		descripcion: 'Consultar catálogo de tours, rutas y costos',
		aliases: ['tours:consultar', 'tours:administrar', 'GESTIONAR_TOURS', 'tours.view', 'mis_tours:consultar'],
	},
	{
		codigo: 'tours.create',
		modulo: 'tours',
		moduloLabel: 'Tours',
		accion: 'Crear',
		descripcion: 'Crear nuevos tours, paradas y estructura de precios',
		aliases: ['tours:administrar', 'GESTIONAR_TOURS'],
	},
	{
		codigo: 'tours.update',
		modulo: 'tours',
		moduloLabel: 'Tours',
		accion: 'Editar',
		descripcion: 'Editar tours existentes, itinerarios y tarifas',
		aliases: ['tours:administrar', 'GESTIONAR_TOURS', 'tours.edit'],
	},
	{
		codigo: 'tours.delete',
		modulo: 'tours',
		moduloLabel: 'Tours',
		accion: 'Eliminar',
		descripcion: 'Eliminar o inactivar tours',
		aliases: ['tours:administrar', 'GESTIONAR_TOURS'],
	},

	// 7. SALIDAS DE TOURS
	{
		codigo: 'departures.read',
		modulo: 'departures',
		moduloLabel: 'Salidas de Tours',
		accion: 'Consultar',
		descripcion: 'Consultar programación de salidas y cupos',
		aliases: ['salidas:consultar', 'salidas:administrar', 'GESTIONAR_SALIDAS', 'mis_salidas:consultar'],
	},
	{
		codigo: 'departures.create',
		modulo: 'departures',
		moduloLabel: 'Salidas de Tours',
		accion: 'Crear',
		descripcion: 'Programar nuevas salidas de tours',
		aliases: ['salidas:administrar', 'GESTIONAR_SALIDAS'],
	},
	{
		codigo: 'departures.update',
		modulo: 'departures',
		moduloLabel: 'Salidas de Tours',
		accion: 'Editar / Asignar guía',
		descripcion: 'Editar salidas, asignar guía y actualizar estado operativo',
		aliases: ['salidas:administrar', 'salidas:actualizar_estado', 'GESTIONAR_SALIDAS'],
	},
	{
		codigo: 'departures.delete',
		modulo: 'departures',
		moduloLabel: 'Salidas de Tours',
		accion: 'Cancelar / Eliminar',
		descripcion: 'Cancelar o eliminar salidas programadas',
		aliases: ['salidas:administrar', 'GESTIONAR_SALIDAS'],
	},

	// 8. CLIENTES (TURISTAS)
	{
		codigo: 'clients.read',
		modulo: 'clients',
		moduloLabel: 'Clientes',
		accion: 'Consultar',
		descripcion: 'Consultar directorio e historial de clientes',
		aliases: ['clientes:consultar', 'clientes:administrar', 'GESTIONAR_TURISTAS', 'clients.view', 'participantes:consultar'],
	},
	{
		codigo: 'clients.create',
		modulo: 'clients',
		moduloLabel: 'Clientes',
		accion: 'Crear',
		descripcion: 'Registrar nuevos clientes',
		aliases: ['clientes:administrar', 'GESTIONAR_TURISTAS'],
	},
	{
		codigo: 'clients.update',
		modulo: 'clients',
		moduloLabel: 'Clientes',
		accion: 'Editar',
		descripcion: 'Actualizar datos de clientes',
		aliases: ['clientes:administrar', 'GESTIONAR_TURISTAS', 'clients.edit'],
	},
	{
		codigo: 'clients.delete',
		modulo: 'clients',
		moduloLabel: 'Clientes',
		accion: 'Eliminar',
		descripcion: 'Eliminar o desactivar clientes',
		aliases: ['clientes:administrar', 'GESTIONAR_TURISTAS'],
	},

	// 9. RESERVAS
	{
		codigo: 'bookings.read',
		modulo: 'bookings',
		moduloLabel: 'Reservas',
		accion: 'Consultar',
		descripcion: 'Consultar reservas y participantes',
		aliases: ['reservas:consultar', 'reservas:administrar', 'reservas:consultar_propias', 'GESTIONAR_RESERVAS', 'bookings.view'],
	},
	{
		codigo: 'bookings.create',
		modulo: 'bookings',
		moduloLabel: 'Reservas',
		accion: 'Crear',
		descripcion: 'Crear nuevas reservas y registrar participantes',
		aliases: ['reservas:crear', 'reservas:administrar', 'CREAR_RESERVA', 'GESTIONAR_RESERVAS'],
	},
	{
		codigo: 'bookings.update',
		modulo: 'bookings',
		moduloLabel: 'Reservas',
		accion: 'Editar',
		descripcion: 'Modificar reservas, cupos y asistencia',
		aliases: ['reservas:administrar', 'GESTIONAR_RESERVAS', 'bookings.edit', 'asistencia:registrar'],
	},
	{
		codigo: 'bookings.cancel',
		modulo: 'bookings',
		moduloLabel: 'Reservas',
		accion: 'Cancelar / Eliminar',
		descripcion: 'Cancelar o eliminar reservas',
		aliases: ['reservas:administrar', 'reservas:cancelar_propias', 'GESTIONAR_RESERVAS', 'bookings.delete'],
	},

	// 10. VENTAS
	{
		codigo: 'sales.read',
		modulo: 'sales',
		moduloLabel: 'Ventas',
		accion: 'Consultar',
		descripcion: 'Consultar ventas y facturación',
		aliases: ['ventas:consultar', 'ventas:administrar', 'GESTIONAR_VENTAS', 'GESTIONAR_FACTURAS', 'sales.view'],
	},
	{
		codigo: 'sales.create',
		modulo: 'sales',
		moduloLabel: 'Ventas',
		accion: 'Crear',
		descripcion: 'Registrar nuevas ventas',
		aliases: ['ventas:administrar', 'GESTIONAR_VENTAS'],
	},
	{
		codigo: 'sales.update',
		modulo: 'sales',
		moduloLabel: 'Ventas',
		accion: 'Editar',
		descripcion: 'Actualizar ventas registradas',
		aliases: ['ventas:administrar', 'GESTIONAR_VENTAS', 'sales.edit'],
	},
	{
		codigo: 'sales.void',
		modulo: 'sales',
		moduloLabel: 'Ventas',
		accion: 'Anular / Eliminar',
		descripcion: 'Anular o eliminar ventas',
		aliases: ['ventas:administrar', 'GESTIONAR_VENTAS', 'sales.delete'],
	},

	// 11. ABONOS Y PAGOS
	{
		codigo: 'payments.read',
		modulo: 'payments',
		moduloLabel: 'Abonos y Pagos',
		accion: 'Consultar',
		descripcion: 'Consultar abonos, pagos y comprobantes',
		aliases: ['pagos:consultar', 'pagos:administrar', 'pagos:consultar_propios', 'GESTIONAR_PAGOS'],
	},
	{
		codigo: 'payments.create',
		modulo: 'payments',
		moduloLabel: 'Abonos y Pagos',
		accion: 'Crear',
		descripcion: 'Registrar nuevos abonos y subir comprobantes',
		aliases: ['pagos:administrar', 'GESTIONAR_PAGOS'],
	},
	{
		codigo: 'payments.update',
		modulo: 'payments',
		moduloLabel: 'Abonos y Pagos',
		accion: 'Editar',
		descripcion: 'Editar abonos registrados',
		aliases: ['pagos:administrar', 'GESTIONAR_PAGOS'],
	},
	{
		codigo: 'payments.delete',
		modulo: 'payments',
		moduloLabel: 'Abonos y Pagos',
		accion: 'Anular / Eliminar',
		descripcion: 'Eliminar o anular abonos',
		aliases: ['pagos:administrar', 'GESTIONAR_PAGOS'],
	},

	// 12. CONFIGURACIÓN Y AUDITORÍA
	{
		codigo: 'settings.read',
		modulo: 'settings',
		moduloLabel: 'Configuración y Auditoría',
		accion: 'Consultar',
		descripcion: 'Consultar configuración, perfil y bitácora de auditoría',
		aliases: ['configuracion:consultar', 'configuracion:administrar', 'auditoria:consultar', 'perfil:consultar'],
	},
	{
		codigo: 'settings.update',
		modulo: 'settings',
		moduloLabel: 'Configuración y Auditoría',
		accion: 'Editar',
		descripcion: 'Modificar parámetros del sistema, facturación e integraciones',
		aliases: ['configuracion:administrar', 'perfil:editar'],
	},
];

export const ROLE_PERMISSIONS_MAP: Record<string, string[]> = {
	ADMINISTRADOR: SYSTEM_PERMISSIONS_CATALOG.flatMap((p) => [p.codigo, ...p.aliases]),
	GUIA: [
		'tours.read',
		'departures.read',
		'departures.update',
		'clients.read',
		'bookings.read',
		'bookings.update',
		'settings.read',
		'perfil:consultar',
		'perfil:editar',
		'mis_tours:consultar',
		'mis_salidas:consultar',
		'participantes:consultar',
		'asistencia:registrar',
		'novedades:registrar',
		'salidas:actualizar_estado',
		'tours:consultar',
	],
	TURISTA: [
		'tours.read',
		'departures.read',
		'bookings.read',
		'bookings.create',
		'bookings.cancel',
		'payments.read',
		'settings.read',
		'tours:consultar',
		'reservas:crear',
		'reservas:consultar_propias',
		'reservas:cancelar_propias',
		'pagos:consultar_propios',
		'perfil:consultar',
		'perfil:editar',
	],
};

export function normalizeCanonicalRole(role: string): string {
	const cleaned = String(role || '')
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.trim()
		.toUpperCase()
		.replace(/[\s-]+/g, '_');
	if (['ADMIN', 'ADMINISTRADOR', 'ADMINISTRATOR'].includes(cleaned)) return 'ADMINISTRADOR';
	if (['GUIDE', 'GUIA', 'GUIA_TURISTICO'].includes(cleaned)) return 'GUIA';
	if (['TURISTA', 'TOURIST', 'CLIENTE'].includes(cleaned)) return 'TURISTA';
	return cleaned || 'TURISTA';
}

export function expandPermissionNames(rawPermNames: string[]): string[] {
	const set = new Set<string>();
	for (const raw of rawPermNames) {
		const norm = String(raw || '').trim();
		if (!norm) continue;
		set.add(norm);
		set.add(norm.toLowerCase());
		for (const def of SYSTEM_PERMISSIONS_CATALOG) {
			if (def.codigo.toLowerCase() === norm.toLowerCase()) {
				// A granular permission (e.g. 'users.read') grants ONLY its own code
				set.add(def.codigo);
			} else if (!norm.includes('.') && def.aliases.some((a) => a.toLowerCase() === norm.toLowerCase())) {
				// Legacy coarse permission from old roles (e.g. 'GESTIONAR_USUARIOS') grants its mapped granular actions
				set.add(def.codigo);
			}
		}
	}
	return Array.from(set);
}

export function getPermissionsForRoles(roles: string[] = [], dbPermissionNames: string[] = []): string[] {
	const set = new Set<string>(expandPermissionNames(dbPermissionNames));
	for (const rawRole of roles) {
		const canonical = normalizeCanonicalRole(rawRole);
		if (canonical === 'ADMINISTRADOR') {
			for (const perm of ROLE_PERMISSIONS_MAP.ADMINISTRADOR ?? []) {
				set.add(perm);
			}
		} else if ((canonical === 'GUIA' || canonical === 'TURISTA') && dbPermissionNames.length === 0) {
			for (const perm of ROLE_PERMISSIONS_MAP[canonical] ?? []) {
				set.add(perm);
			}
		}
	}
	return Array.from(set);
}

export function hasPermission(
	userRoles: string[] | undefined,
	requiredPermission: string,
	userPermissions?: string[],
): boolean {
	if (!userRoles || userRoles.length === 0) return false;
	if (userRoles.some((r) => normalizeCanonicalRole(r) === 'ADMINISTRADOR')) return true;
	const effective = new Set<string>(
		expandPermissionNames([
			...(userPermissions ?? []),
			...getPermissionsForRoles(userRoles, userPermissions ?? []),
		]),
	);
	const reqLower = requiredPermission.toLowerCase();
	for (const p of effective) {
		if (p.toLowerCase() === reqLower) return true;
	}
	return false;
}

let schemaReadyPromise: Promise<void> | null = null;

export function ensureRbacSchema(): Promise<void> {
	if (!schemaReadyPromise) {
		schemaReadyPromise = (async () => {
			try {
				// Fast check: if granular permissions are already seeded, skip DDL and bulk upsert
				const quickCheck = await query<{ total: number }>(
					`SELECT count(*)::int AS total FROM artetours.permisos WHERE nombre LIKE '%.%'`,
				).catch(() => ({ rows: [{ total: 0 }] }));

				if ((quickCheck.rows[0]?.total ?? 0) < SYSTEM_PERMISSIONS_CATALOG.length) {
					await query(`
						CREATE TABLE IF NOT EXISTS artetours.auditoria (
							id_auditoria BIGSERIAL PRIMARY KEY,
							id_usuario BIGINT REFERENCES artetours.usuarios(id_usuario) ON DELETE SET NULL,
							rol_usuario VARCHAR(50),
							accion VARCHAR(120) NOT NULL,
							entidad VARCHAR(80) NOT NULL,
							id_entidad VARCHAR(80),
							detalle JSONB DEFAULT '{}'::jsonb,
							fecha_evento TIMESTAMPTZ NOT NULL DEFAULT NOW()
						);
						ALTER TABLE artetours.guias
							ADD COLUMN IF NOT EXISTS estado_aprobacion VARCHAR(30) NOT NULL DEFAULT 'APROBADO';
						ALTER TABLE artetours.reserva_participantes
							ADD COLUMN IF NOT EXISTS asistio BOOLEAN NOT NULL DEFAULT FALSE,
							ADD COLUMN IF NOT EXISTS novedad_participante TEXT;
						CREATE TABLE IF NOT EXISTS artetours.salida_novedades (
							id_novedad BIGSERIAL PRIMARY KEY,
							id_salida BIGINT NOT NULL REFERENCES artetours.salidas_tour(id_salida) ON DELETE CASCADE,
							id_guia BIGINT REFERENCES artetours.usuarios(id_usuario) ON DELETE SET NULL,
							tipo VARCHAR(60) NOT NULL DEFAULT 'GENERAL',
							descripcion TEXT NOT NULL,
							fecha_reporte TIMESTAMPTZ NOT NULL DEFAULT NOW()
						);
					`);

					// Single batch UPSERT for all 44 permissions (1 roundtrip instead of 44)
					const codes = SYSTEM_PERMISSIONS_CATALOG.map((p) => p.codigo);
					const descs = SYSTEM_PERMISSIONS_CATALOG.map((p) => p.descripcion);
					await query(
						`INSERT INTO artetours.permisos (nombre, descripcion)
						 SELECT * FROM unnest($1::text[], $2::text[])
						 ON CONFLICT (nombre) DO UPDATE SET descripcion = EXCLUDED.descripcion`,
						[codes, descs],
					);

					await query(`
						INSERT INTO artetours.rol_permisos (id_rol, id_permiso)
						SELECT r.id_rol, p.id_permiso
						FROM artetours.roles r
						CROSS JOIN artetours.permisos p
						WHERE UPPER(TRIM(r.nombre)) = 'ADMINISTRADOR'
						  AND p.nombre LIKE '%.%'
						ON CONFLICT DO NOTHING;

						INSERT INTO artetours.rol_permisos (id_rol, id_permiso)
						SELECT r.id_rol, p.id_permiso
						FROM artetours.roles r
						JOIN artetours.permisos p ON p.nombre IN ('tours.read', 'departures.read', 'departures.update', 'clients.read', 'bookings.read', 'bookings.update', 'settings.read')
						WHERE UPPER(TRANSLATE(TRIM(r.nombre), 'áéíóúÁÉÍÓÚüÜ', 'aeiouAEIOUuU')) IN ('GUIA', 'GUIDE')
						  AND NOT EXISTS (
							SELECT 1 FROM artetours.rol_permisos rp2
							JOIN artetours.permisos p2 ON p2.id_permiso = rp2.id_permiso
							WHERE rp2.id_rol = r.id_rol AND p2.nombre LIKE '%.%'
						  )
						ON CONFLICT DO NOTHING;

						INSERT INTO artetours.rol_permisos (id_rol, id_permiso)
						SELECT r.id_rol, p.id_permiso
						FROM artetours.roles r
						JOIN artetours.permisos p ON p.nombre IN ('tours.read', 'departures.read', 'bookings.read', 'bookings.create', 'bookings.cancel', 'payments.read', 'settings.read')
						WHERE UPPER(TRIM(r.nombre)) IN ('TURISTA', 'CLIENTE')
						  AND NOT EXISTS (
							SELECT 1 FROM artetours.rol_permisos rp2
							JOIN artetours.permisos p2 ON p2.id_permiso = rp2.id_permiso
							WHERE rp2.id_rol = r.id_rol AND p2.nombre LIKE '%.%'
						  )
						ON CONFLICT DO NOTHING;
					`);
				}
			} catch {
				// Ignore if schema check fails on initial cold start
			}
		})();
	}
	return schemaReadyPromise;
}

export async function recordAuditLog(params: {
	id_usuario?: number | null;
	rol_usuario?: string | null;
	accion: string;
	entidad: string;
	id_entidad?: string | number | null;
	detalle?: Record<string, unknown>;
}) {
	try {
		await ensureRbacSchema();
		await query(
			`INSERT INTO artetours.auditoria (id_usuario, rol_usuario, accion, entidad, id_entidad, detalle)
			 VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
			[
				params.id_usuario ?? null,
				params.rol_usuario ?? null,
				params.accion,
				params.entidad,
				params.id_entidad != null ? String(params.id_entidad) : null,
				JSON.stringify(params.detalle ?? {}),
			],
		);
	} catch {
		// Audit logging must not crash request handling if DB is busy
	}
}

export async function getPrincipalAdmin(): Promise<{ id_usuario: number; correo: string; nombre: string; apellido: string; password_hash: string } | null> {
	await ensureRbacSchema();
	const res = await query<{ id_usuario: number; correo: string; nombre: string; apellido: string; password_hash: string }>(`
		SELECT u.id_usuario, u.correo, u.nombre, u.apellido, u.password_hash
		FROM artetours.usuarios u
		JOIN artetours.usuario_roles ur ON ur.id_usuario = u.id_usuario
		JOIN artetours.roles r ON r.id_rol = ur.id_rol
		WHERE UPPER(TRIM(r.nombre)) IN ('ADMINISTRADOR', 'ADMIN')
		ORDER BY u.id_usuario ASC
		LIMIT 1
	`);
	return res.rows[0] ?? null;
}

export async function verifyPrincipalAdminAuthorization(principalPassword: string | undefined | null): Promise<{ id_usuario: number; correo: string }> {
	const principal = await getPrincipalAdmin();
	if (!principal) {
		throw Object.assign(new Error('No se encontró un Administrador Principal registrado en el sistema.'), { status: 403 });
	}
	if (!principalPassword || typeof principalPassword !== 'string' || !principalPassword.trim()) {
		throw Object.assign(
			new Error(`Para asignar el rol de Administrador se requiere la contraseña de autorización del Administrador Principal (${principal.correo}).`),
			{ status: 403 },
		);
	}
	const isValid = await verifyPassword(principalPassword.trim(), principal.password_hash);
	if (!isValid) {
		throw Object.assign(
			new Error('La contraseña de autorización del Administrador Principal es incorrecta. No se autorizó la asignación del rol Administrador.'),
			{ status: 403 },
		);
	}
	return { id_usuario: principal.id_usuario, correo: principal.correo };
}
