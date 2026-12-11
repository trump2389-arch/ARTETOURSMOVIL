import { api, isApiConfigured } from "@/shared/lib/api";
import { exportStyledExcel } from "@/shared/lib/exportExcel";

const withMockDelay = async (data) => data;

export const USER_ROLE_OPTIONS = [
    { value: "1", label: "Administrador" },
    { value: "2", label: "Guía" },
    { value: "3", label: "Turista" },
];

export const USER_STATUS_OPTIONS = [
    { value: "all", label: "Todos" },
    { value: "ACTIVO", label: "Activos" },
    { value: "INACTIVO", label: "Inactivos" },
    { value: "BLOQUEADO", label: "Bloqueados" },
];

export const USER_DEPARTMENT_OPTIONS = [
    { value: "Administración", label: "Administración" },
    { value: "Atención al cliente", label: "Atención al cliente" },
    { value: "Calidad", label: "Calidad" },
    { value: "Comercial", label: "Comercial" },
    { value: "Comunicaciones", label: "Comunicaciones" },
    { value: "Compras", label: "Compras" },
    { value: "Contabilidad y finanzas", label: "Contabilidad y finanzas" },
    { value: "Dirección general", label: "Dirección general" },
    { value: "Experiencias", label: "Experiencias" },
    { value: "Guías turísticos", label: "Guías turísticos" },
    { value: "Logística", label: "Logística" },
    { value: "Marketing", label: "Marketing" },
    { value: "Operaciones", label: "Operaciones" },
    { value: "Producto turístico", label: "Producto turístico" },
    { value: "Recursos Humanos", label: "Recursos Humanos" },
    { value: "Reservas", label: "Reservas" },
    { value: "Seguridad y salud en el trabajo", label: "Seguridad y salud en el trabajo" },
    { value: "Servicio al cliente", label: "Servicio al cliente" },
    { value: "Tecnología", label: "Tecnología" },
    { value: "Ventas", label: "Ventas" },
];

export const SYSTEM_PERMISSION_MODULES = [
    {
        key: "dashboard",
        label: "Dashboard y Reportes",
        description: "Acceso a métricas generales, gráficas ejecutivas y exportación de reportes.",
    },
    {
        key: "roles",
        label: "Roles y Permisos",
        description: "Administración de perfiles de acceso y asignación de privilegios por módulo.",
    },
    {
        key: "users",
        label: "Usuarios",
        description: "Gestión de cuentas de usuarios internos, estados y asignación de roles.",
    },
    {
        key: "guides",
        label: "Guías Turísticos",
        description: "Administración del equipo de guías, certificaciones, idiomas y aprobaciones.",
    },
    {
        key: "categories",
        label: "Categorías de Tours",
        description: "Clasificación temática del catálogo de experiencias turísticas.",
    },
    {
        key: "tours",
        label: "Tours",
        description: "Catálogo de experiencias, rutas geográficas, paradas y costos base.",
    },
    {
        key: "departures",
        label: "Salidas de Tours",
        description: "Programación de fechas, cupos disponibles y asignación de guías a grupos.",
    },
    {
        key: "clients",
        label: "Clientes",
        description: "Directorio de turistas registrados, documentos e historial de viajes.",
    },
    {
        key: "bookings",
        label: "Reservas",
        description: "Control de reservaciones grupales, participantes, estados y cancelaciones.",
    },
    {
        key: "sales",
        label: "Ventas",
        description: "Facturación de reservas confirmadas, descuentos e impuestos.",
    },
    {
        key: "payments",
        label: "Abonos y Pagos",
        description: "Registro de abonos parciales o totales y verificación de comprobantes.",
    },
    {
        key: "settings",
        label: "Configuración y Auditoría",
        description: "Parámetros generales del sistema, integraciones y bitácora de seguridad.",
    },
];

export const ALL_PERMISSIONS = [
    // 1. Dashboard y Reportes
    { id: 101, key: "dashboard.read", moduleKey: "dashboard", moduleLabel: "Dashboard y Reportes", action: "Consultar", label: "Consultar indicadores y panel principal" },
    { id: 102, key: "reports.export", moduleKey: "dashboard", moduleLabel: "Dashboard y Reportes", action: "Exportar", label: "Exportar reportes y estadísticas" },
    // 2. Roles y Permisos
    { id: 103, key: "roles.read", moduleKey: "roles", moduleLabel: "Roles y Permisos", action: "Consultar", label: "Consultar roles y matriz de permisos" },
    { id: 104, key: "roles.create", moduleKey: "roles", moduleLabel: "Roles y Permisos", action: "Crear", label: "Crear nuevos roles personalizados" },
    { id: 105, key: "roles.update", moduleKey: "roles", moduleLabel: "Roles y Permisos", action: "Editar", label: "Editar roles y asignar permisos" },
    { id: 106, key: "roles.delete", moduleKey: "roles", moduleLabel: "Roles y Permisos", action: "Eliminar", label: "Eliminar o desactivar roles" },
    // 3. Usuarios
    { id: 107, key: "users.read", moduleKey: "users", moduleLabel: "Usuarios", action: "Consultar", label: "Consultar listado y detalle de usuarios" },
    { id: 108, key: "users.create", moduleKey: "users", moduleLabel: "Usuarios", action: "Crear", label: "Crear nuevos usuarios del sistema" },
    { id: 109, key: "users.update", moduleKey: "users", moduleLabel: "Usuarios", action: "Editar", label: "Editar datos y rol de usuarios" },
    { id: 110, key: "users.deactivate", moduleKey: "users", moduleLabel: "Usuarios", action: "Desactivar / Eliminar", label: "Activar, desactivar o eliminar usuarios" },
    // 4. Guías Turísticos
    { id: 111, key: "guides.read", moduleKey: "guides", moduleLabel: "Guías Turísticos", action: "Consultar", label: "Consultar guías turísticos y su disponibilidad" },
    { id: 112, key: "guides.create", moduleKey: "guides", moduleLabel: "Guías Turísticos", action: "Crear", label: "Registrar nuevos guías turísticos" },
    { id: 113, key: "guides.update", moduleKey: "guides", moduleLabel: "Guías Turísticos", action: "Editar", label: "Editar información, idiomas y certificaciones de guías" },
    { id: 114, key: "guides.approve", moduleKey: "guides", moduleLabel: "Guías Turísticos", action: "Aprobar / Desactivar", label: "Aprobar solicitudes de guías, activar, desactivar o eliminar" },
    // 5. Categorías de Tours
    { id: 115, key: "categories.read", moduleKey: "categories", moduleLabel: "Categorías de Tours", action: "Consultar", label: "Consultar categorías de tours" },
    { id: 116, key: "categories.create", moduleKey: "categories", moduleLabel: "Categorías de Tours", action: "Crear", label: "Crear nuevas categorías de tours" },
    { id: 117, key: "categories.update", moduleKey: "categories", moduleLabel: "Categorías de Tours", action: "Editar", label: "Editar categorías de tours" },
    { id: 118, key: "categories.delete", moduleKey: "categories", moduleLabel: "Categorías de Tours", action: "Eliminar", label: "Eliminar o desactivar categorías de tours" },
    // 6. Tours
    { id: 119, key: "tours.read", moduleKey: "tours", moduleLabel: "Tours", action: "Consultar", label: "Consultar catálogo de tours, rutas y costos" },
    { id: 120, key: "tours.create", moduleKey: "tours", moduleLabel: "Tours", action: "Crear", label: "Crear nuevos tours, paradas y estructura de precios" },
    { id: 121, key: "tours.update", moduleKey: "tours", moduleLabel: "Tours", action: "Editar", label: "Editar tours existentes, itinerarios y tarifas" },
    { id: 122, key: "tours.delete", moduleKey: "tours", moduleLabel: "Tours", action: "Eliminar", label: "Eliminar o inactivar tours" },
    // 7. Salidas de Tours
    { id: 123, key: "departures.read", moduleKey: "departures", moduleLabel: "Salidas de Tours", action: "Consultar", label: "Consultar programación de salidas y cupos" },
    { id: 124, key: "departures.create", moduleKey: "departures", moduleLabel: "Salidas de Tours", action: "Crear", label: "Programar nuevas salidas de tours" },
    { id: 125, key: "departures.update", moduleKey: "departures", moduleLabel: "Salidas de Tours", action: "Editar / Asignar guía", label: "Editar salidas, asignar guía y actualizar estado operativo" },
    { id: 126, key: "departures.delete", moduleKey: "departures", moduleLabel: "Salidas de Tours", action: "Cancelar / Eliminar", label: "Cancelar o eliminar salidas programadas" },
    // 8. Clientes
    { id: 127, key: "clients.read", moduleKey: "clients", moduleLabel: "Clientes", action: "Consultar", label: "Consultar directorio e historial de clientes" },
    { id: 128, key: "clients.create", moduleKey: "clients", moduleLabel: "Clientes", action: "Crear", label: "Registrar nuevos clientes" },
    { id: 129, key: "clients.update", moduleKey: "clients", moduleLabel: "Clientes", action: "Editar", label: "Actualizar datos de clientes" },
    { id: 130, key: "clients.delete", moduleKey: "clients", moduleLabel: "Clientes", action: "Eliminar", label: "Eliminar o desactivar clientes" },
    // 9. Reservas
    { id: 131, key: "bookings.read", moduleKey: "bookings", moduleLabel: "Reservas", action: "Consultar", label: "Consultar reservas y participantes" },
    { id: 132, key: "bookings.create", moduleKey: "bookings", moduleLabel: "Reservas", action: "Crear", label: "Crear nuevas reservas y registrar participantes" },
    { id: 133, key: "bookings.update", moduleKey: "bookings", moduleLabel: "Reservas", action: "Editar", label: "Modificar reservas, cupos y asistencia" },
    { id: 134, key: "bookings.cancel", moduleKey: "bookings", moduleLabel: "Reservas", action: "Cancelar / Eliminar", label: "Cancelar o eliminar reservas" },
    // 10. Ventas
    { id: 135, key: "sales.read", moduleKey: "sales", moduleLabel: "Ventas", action: "Consultar", label: "Consultar ventas y facturación" },
    { id: 136, key: "sales.create", moduleKey: "sales", moduleLabel: "Ventas", action: "Crear", label: "Registrar nuevas ventas" },
    { id: 137, key: "sales.update", moduleKey: "sales", moduleLabel: "Ventas", action: "Editar", label: "Actualizar ventas registradas" },
    { id: 138, key: "sales.void", moduleKey: "sales", moduleLabel: "Ventas", action: "Anular / Eliminar", label: "Anular o eliminar ventas" },
    // 11. Abonos y Pagos
    { id: 139, key: "payments.read", moduleKey: "payments", moduleLabel: "Abonos y Pagos", action: "Consultar", label: "Consultar abonos, pagos y comprobantes" },
    { id: 140, key: "payments.create", moduleKey: "payments", moduleLabel: "Abonos y Pagos", action: "Crear", label: "Registrar nuevos abonos y subir comprobantes" },
    { id: 141, key: "payments.update", moduleKey: "payments", moduleLabel: "Abonos y Pagos", action: "Editar", label: "Editar abonos registrados" },
    { id: 142, key: "payments.delete", moduleKey: "payments", moduleLabel: "Abonos y Pagos", action: "Anular / Eliminar", label: "Eliminar o anular abonos" },
    // 12. Configuración y Auditoría
    { id: 143, key: "settings.read", moduleKey: "settings", moduleLabel: "Configuración y Auditoría", action: "Consultar", label: "Consultar configuración, perfil y bitácora de auditoría" },
    { id: 144, key: "settings.update", moduleKey: "settings", moduleLabel: "Configuración y Auditoría", action: "Editar", label: "Modificar parámetros del sistema, facturación e integraciones" },
];

const ROLE_NAMES_BY_ID = {
    1: "Administrador",
    2: "Guía",
    3: "Turista",
};

export const mockUsers = [
    { id: 1, nombre: "Juan", apellido: "Pérez", correo: "juan@ejemplo.com", telefono: "+57 300 123 4567", rolIds: [1], estado: "ACTIVO", creado_en: "2024-01-15", ultimo_login: "2026-06-03 09:30", cargo: "Gerente General", departamento: "Administración", direccion: "Medellín, Colombia", roles: [{ id: 1, nombre: "Administrador" }] },
    { id: 2, nombre: "María", apellido: "González", correo: "maria@ejemplo.com", telefono: "+57 301 234 5678", rolIds: [2], estado: "ACTIVO", creado_en: "2024-02-20", ultimo_login: "2026-06-02 14:20", cargo: "Guía Senior", departamento: "Operaciones", direccion: "Medellín, Colombia", roles: [{ id: 2, nombre: "Guía" }] },
    { id: 3, nombre: "Carlos", apellido: "Rodríguez", correo: "carlos@ejemplo.com", telefono: "+57 302 345 6789", rolIds: [3], estado: "INACTIVO", creado_en: "2024-03-10", ultimo_login: "2026-05-28 10:15", cargo: "Turista", departamento: "Experiencias", direccion: "Medellín, Colombia", roles: [{ id: 3, nombre: "Turista" }] },
    { id: 4, nombre: "Ana", apellido: "Martínez", correo: "ana@ejemplo.com", telefono: "+57 303 456 7890", rolIds: [2], estado: "ACTIVO", creado_en: "2024-04-05", ultimo_login: "2026-06-03 08:45", cargo: "Guía", departamento: "Operaciones", direccion: "Medellín, Colombia", roles: [{ id: 2, nombre: "Guía" }] },
    { id: 5, nombre: "Luis", apellido: "Sánchez", correo: "luis@ejemplo.com", telefono: "+57 304 567 8901", rolIds: [1], estado: "ACTIVO", creado_en: "2024-05-12", ultimo_login: "2026-06-03 11:00", cargo: "Administrador de Sistemas", departamento: "Administración", direccion: "Medellín, Colombia", roles: [{ id: 1, nombre: "Administrador" }] },
    { id: 6, nombre: "Patricia", apellido: "López", correo: "patricia@ejemplo.com", telefono: "+57 305 678 9012", rolIds: [3], estado: "ACTIVO", creado_en: "2024-06-18", ultimo_login: "2026-06-02 16:30", cargo: "Turista", departamento: "Experiencias", direccion: "Medellín, Colombia", roles: [{ id: 3, nombre: "Turista" }] },
    { id: 7, nombre: "Roberto", apellido: "Díaz", correo: "roberto@ejemplo.com", telefono: "+57 306 789 0123", rolIds: [2], estado: "ACTIVO", creado_en: "2024-07-22", ultimo_login: "2026-06-01 12:00", cargo: "Guía", departamento: "Operaciones", direccion: "Medellín, Colombia", roles: [{ id: 2, nombre: "Guía" }] },
    { id: 8, nombre: "Sandra", apellido: "Torres", correo: "sandra@ejemplo.com", telefono: "+57 307 890 1234", rolIds: [3], estado: "BLOQUEADO", creado_en: "2024-08-30", ultimo_login: "2026-05-20 09:00", cargo: "Turista", departamento: "Experiencias", direccion: "Medellín, Colombia", roles: [{ id: 3, nombre: "Turista" }] },
];

export const mockRoles = [
    {
        id: 1,
        nombre: "Administrador",
        descripcion: "Acceso total al sistema",
        activo: true,
        permisosIds: ALL_PERMISSIONS.map((p) => p.id),
        usuarios_asignados: 2,
        creado_en: "2024-01-10",
    },
    {
        id: 2,
        nombre: "Guía",
        descripcion: "Gestión de tours y grupos asignados",
        activo: true,
        permisosIds: [9, 13, 17],
        usuarios_asignados: 5,
        creado_en: "2024-02-15",
    },
    {
        id: 3,
        nombre: "Turista",
        descripcion: "Consulta y reserva de experiencias",
        activo: true,
        permisosIds: [13, 14, 15, 17, 18],
        usuarios_asignados: 3,
        creado_en: "2024-03-20",
    },
];

export const emptyUserForm = {
    tipo_documento: "CC",
    cedula: "",
    firstName: "",
    lastName: "",
    correo: "",
    password: "",
    telefono: "",
    rolId: "",
    estado: "ACTIVO",
    cargo: "",
    departamento: "",
};

export const emptyRoleForm = {
    nombre: "",
    descripcion: "",
    activo: true,
    permisosIds: [],
};

function mapUserRoles(roles) {
    if (!roles || !Array.isArray(roles)) return [];
    return roles.map((r) => ({
        id: r.id ?? r.rol_id,
        nombre: r.nombre ?? ROLE_NAMES_BY_ID[r.id ?? r.rol_id] ?? "Rol",
    }));
}

function resolveSingleUserRoleIds(payload, { required = false } = {}) {
    const rawArr = payload?.rol_ids ?? payload?.rolIds;
    const rawSingle = payload?.rolId ?? payload?.rol_id;
    const hasRoleInput = rawArr !== undefined || (rawSingle !== undefined && rawSingle !== "");
    if (!hasRoleInput) {
        if (required) {
            throw new Error("Debes seleccionar exactamente un rol para el usuario.");
        }
        return undefined;
    }
    const collected = [];
    if (Array.isArray(rawArr)) {
        for (const id of rawArr) {
            const num = Number(id);
            if (Number.isInteger(num) && num > 0) collected.push(num);
        }
    }
    if (rawSingle !== undefined && rawSingle !== null && rawSingle !== "") {
        const num = Number(rawSingle);
        if (Number.isInteger(num) && num > 0) collected.push(num);
    }
    const uniqueIds = Array.from(new Set(collected));
    if (uniqueIds.length > 1) {
        throw new Error("Un usuario solo puede tener un único rol asignado a la vez.");
    }
    if (uniqueIds.length === 0) {
        throw new Error("Debes seleccionar un rol válido para el usuario.");
    }
    return [uniqueIds[0]];
}

function normalizeUserFromDb(u) {
    const rawRolIds = (u.rol_ids ?? u.rolIds ?? []).slice(0, 1);
    const rawRoles = mapUserRoles(u.roles ?? u.roles_data ?? []).slice(0, 1);
    return {
        id: u.id ?? u.id_usuario,
        tipo_documento: u.tipo_documento ?? "CC",
        cedula: u.cedula ?? "",
        nombre: u.nombre ?? u.firstName ?? "",
        apellido: u.apellido ?? u.lastName ?? "",
        correo: u.correo ?? u.email ?? "",
        telefono: u.telefono ?? u.phone ?? "",
        rolIds: rawRolIds,
        estado: u.estado ?? u.status ?? "ACTIVO",
        cargo: u.cargo ?? "",
        departamento: u.departamento ?? "",
        direccion: u.direccion ?? u.address ?? "",
        creado_en: u.creado_en ?? u.createdAt ?? new Date().toISOString().split("T")[0],
        ultimo_login: u.ultimo_login ?? u.lastLogin ?? null,
        es_admin_principal: Boolean(u.es_admin_principal),
        puede_eliminar: u.puede_eliminar !== undefined ? Boolean(u.puede_eliminar) : !Boolean(u.es_admin_principal),
        roles: rawRoles,
    };
}

function normalizeRoleFromDb(r) {
    return {
        id: r.id ?? r.id_rol,
        nombre: r.nombre ?? "",
        descripcion: r.descripcion ?? "",
        activo: typeof r.activo === "boolean" ? r.activo : r.status === "active" ? true : false,
        permisosIds: r.permisos_ids ?? r.permisosIds ?? [],
        usuarios_asignados: r.usuarios_asignados ?? r.usersCount ?? 0,
        creado_en: r.creado_en ?? r.createdAt ?? new Date().toISOString().split("T")[0],
    };
}

function getPermissionKeysByIds(ids) {
    if (!ids || !Array.isArray(ids)) return [];
    return ids
        .map((id) => ALL_PERMISSIONS.find((permission) => permission.id === Number(id))?.label)
        .filter(Boolean);
}

let permissionCatalogLoaded = false;

export async function refreshPermissionCatalog(force = false) {
    if (!isApiConfigured) return ALL_PERMISSIONS;
    if (permissionCatalogLoaded && !force) return ALL_PERMISSIONS;
    const permissions = await api.get("/permissions");
    const mapped = permissions.map((permission) => {
        const key = String(permission.nombre || "").toLowerCase();
        const prefix = key.split(".")[0];
        const modMeta =
            SYSTEM_PERMISSION_MODULES.find((m) => m.key === (permission.modulo || prefix)) ||
            SYSTEM_PERMISSION_MODULES.find((m) => m.key === "dashboard");
        return {
            id: Number(permission.id_permiso ?? permission.id),
            key,
            moduleKey: permission.modulo || modMeta?.key || "general",
            moduleLabel: permission.modulo_label || modMeta?.label || "General",
            action: permission.accion || "Permiso",
            label: permission.descripcion || permission.nombre,
        };
    });
    if (mapped.length > 0) {
        ALL_PERMISSIONS.splice(0, ALL_PERMISSIONS.length, ...mapped);
        permissionCatalogLoaded = true;
    }
    return ALL_PERMISSIONS;
}

export const userServices = {
    getInitials(nombre, apellido = "") {
        const n = String(nombre || "").trim();
        const a = String(apellido || "").trim();
        const full = [n, a].filter(Boolean).join(" ");
        if (!full) return "--";
        return full
            .split(" ")
            .map((w) => w[0])
            .filter(Boolean)
            .join("")
            .toUpperCase()
            .slice(0, 2);
    },

    getFullName(user) {
        if (!user) return "";
        if (user.name) return user.name;
        return [user.nombre, user.apellido].filter(Boolean).join(" ").trim() || user.correo || "";
    },

    getRolesLabel(user) {
        if (!user) return "";
        if (user.role) return user.role;
        if (user.roles && Array.isArray(user.roles)) {
            return user.roles.map((r) => r.nombre).join(", ");
        }
        if (user.rolIds && Array.isArray(user.rolIds)) {
            return user.rolIds.map((id) => ROLE_NAMES_BY_ID[Number(id)] || "Rol").join(", ");
        }
        return "";
    },

    computeStats(users, filteredCount) {
        return {
            total: users.length,
            active: users.filter((u) => (u.estado ?? u.status) === "ACTIVO" || (u.estado ?? u.status) === "active").length,
            inactive: users.filter((u) => (u.estado ?? u.status) === "INACTIVO" || (u.estado ?? u.status) === "inactive").length,
            blocked: users.filter((u) => (u.estado ?? u.status) === "BLOQUEADO").length,
            filtered: filteredCount,
        };
    },

    roleStats(roles) {
        return {
            total: roles.length,
            active: roles.filter((r) => (r.activo === true) || r.status === "active").length,
            assignedUsers: roles.reduce((sum, r) => sum + (r.usuarios_asignados ?? r.usersCount ?? 0), 0),
        };
    },

    exportCSV(users) {
        const headers = ["ID", "Nombre", "Apellido", "Correo Electrónico", "Teléfono", "Rol", "Estado", "Área de Trabajo", "Fecha Creación"];
        const rows = users.map((user) => [
            Number(user.id ?? 0),
            user.nombre ?? user.firstName ?? "",
            user.apellido ?? user.lastName ?? "",
            user.correo ?? user.email ?? "",
            user.telefono ?? user.phone ?? "",
            userServices.getRolesLabel(user),
            user.estado ?? user.status ?? "",
            user.departamento ?? user.department ?? "",
            user.creado_en ?? user.createdAt ?? "",
        ]);
        exportStyledExcel({
            filename: "usuarios",
            sheetName: "Usuarios",
            title: "Listado de Usuarios",
            headers,
            rows,
        });
    },

    async getUsers() {
        if (isApiConfigured) {
            const data = await api.get("/users");
            return data.map((user) => normalizeUserFromDb({
                ...user,
                id: user.id_usuario,
                creado_en: user.fecha_creacion,
                ultimo_login: user.ultimo_acceso,
                rol_ids: user.rol_ids ?? [],
                roles: (user.roles || []).map((nombre, index) => ({ id: user.rol_ids?.[index], nombre })),
            }));
        }
        return withMockDelay(mockUsers.map(normalizeUserFromDb), 500);
    },

    async createUser(payload) {
        const { rol_ids, password, principalAdminPassword, ...userData } = payload;
        const singleRoleIds = resolveSingleUserRoleIds(payload, { required: true });
        if (isApiConfigured) {
            const created = await api.post("/users", {
                tipo_documento: userData.tipo_documento,
                cedula: userData.cedula,
                nombre: userData.nombre ?? userData.firstName,
                apellido: userData.apellido ?? userData.lastName,
                correo: userData.correo,
                ...(password ? { password } : {}),
                ...(principalAdminPassword ? { principalAdminPassword } : {}),
                telefono: userData.telefono,
                estado: userData.estado,
                cargo: userData.cargo,
                departamento: userData.departamento,
                rol_ids: singleRoleIds,
            });
            return normalizeUserFromDb({ ...created, id: created.id_usuario, creado_en: created.fecha_creacion, roles: (created.roles || []).map((nombre, index) => ({ id: created.rol_ids?.[index], nombre })) });
        }
        const cleanUserData = {
            nombre: userData.nombre,
            apellido: userData.apellido,
            correo: userData.correo,
            telefono: userData.telefono || null,
            estado: userData.estado || "ACTIVO",
            cargo: userData.cargo || null,
            departamento: userData.departamento || null,
            direccion: userData.direccion || null,
            contrasena_hash: password || "mock_hash_temporal",
        };
        const newId = Math.max(...mockUsers.map((u) => u.id), 0) + 1;
        const newUser = normalizeUserFromDb({
            id: newId,
            ...cleanUserData,
            creado_en: new Date().toISOString().split("T")[0],
            ultimo_login: null,
            rol_ids: singleRoleIds,
            roles: singleRoleIds.map((id) => ({ id, nombre: ROLE_NAMES_BY_ID[id] || "Rol" })),
        });
        mockUsers.push(newUser);
        return newUser;
    },

    async updateUser(userId, payload) {
        const { rol_ids, password, principalAdminPassword, ...userData } = payload;
        const singleRoleIds = resolveSingleUserRoleIds(payload, { required: false });
        if (isApiConfigured) {
            const updated = await api.put(`/users/${userId}`, {
                tipo_documento: userData.tipo_documento,
                cedula: userData.cedula,
                nombre: userData.nombre ?? userData.firstName,
                apellido: userData.apellido ?? userData.lastName,
                correo: userData.correo,
                ...(password ? { password } : {}),
                ...(principalAdminPassword ? { principalAdminPassword } : {}),
                telefono: userData.telefono,
                estado: userData.estado,
                cargo: userData.cargo,
                departamento: userData.departamento,
                ...(singleRoleIds ? { rol_ids: singleRoleIds } : {}),
            });
            return normalizeUserFromDb({ ...updated, id: updated.id_usuario, creado_en: updated.fecha_creacion, roles: (updated.roles || []).map((nombre, index) => ({ id: updated.rol_ids?.[index], nombre })) });
        }
        const cleanUserData = {
            nombre: userData.nombre,
            apellido: userData.apellido,
            correo: userData.correo,
            telefono: userData.telefono || null,
            estado: userData.estado || "ACTIVO",
            cargo: userData.cargo || null,
            departamento: userData.departamento || null,
            direccion: userData.direccion || null,
        };
        if (password) {
            cleanUserData.contrasena_hash = password;
        }
        const idx = mockUsers.findIndex((u) => u.id === userId);
        if (idx < 0) throw new Error("Usuario no encontrado");
        const nextRoleIds = singleRoleIds ?? mockUsers[idx].rolIds.slice(0, 1);
        const updated = normalizeUserFromDb({
            ...mockUsers[idx],
            ...cleanUserData,
            rol_ids: nextRoleIds,
            roles: nextRoleIds.map((id) => ({ id, nombre: ROLE_NAMES_BY_ID[id] || "Rol" })),
        });
        mockUsers[idx] = updated;
        return updated;
    },

    async deleteUser(userId) {
        if (isApiConfigured) {
            return api.delete(`/users/${userId}`);
        }
        const idx = mockUsers.findIndex((u) => u.id === userId);
        if (idx < 0) throw new Error("Usuario no encontrado");
        mockUsers.splice(idx, 1);
        return { action: "deleted" };
    },

    async toggleUserStatus(userId, explicitEstado = null) {
        if (isApiConfigured) {
            let nextEstado = explicitEstado;
            if (!nextEstado) {
                const user = (await api.get("/users")).find((item) => Number(item.id_usuario) === Number(userId));
                if (!user) throw new Error("Usuario no encontrado");
                nextEstado = user.estado === "ACTIVO" ? "INACTIVO" : "ACTIVO";
            }
            await api.put(`/users/${userId}`, { estado: nextEstado });
            return nextEstado;
        }
        const user = mockUsers.find((u) => u.id === userId);
        if (!user) throw new Error("Usuario no encontrado");
        const current = user.estado ?? user.status ?? "ACTIVO";
        const next = explicitEstado || (current === "ACTIVO" || current === "active" ? "INACTIVO" : "ACTIVO");
        user.estado = next;
        if (user.status) delete user.status;
        return next;
    },

    async getRoles() {
        if (isApiConfigured) {
            const data = await api.get("/roles");
            return data.map((role) => normalizeRoleFromDb({
                ...role,
                id: role.id_rol,
                activo: true,
                permisos_ids: role.permisos_ids ?? [],
                creado_en: role.fecha_creacion,
            }));
        }
        return withMockDelay(mockRoles.map(normalizeRoleFromDb), 500);
    },

    async createRole(payload) {
        const { permisos_ids, ...roleData } = payload;
        if (isApiConfigured) {
            const created = await api.post("/roles", { nombre: roleData.nombre, descripcion: roleData.descripcion, permisos_ids: permisos_ids ?? payload.permisosIds ?? [] });
            return normalizeRoleFromDb({ ...created, id: created.id_rol, activo: true });
        }
        const cleanRoleData = {
            nombre: roleData.nombre,
            descripcion: roleData.descripcion || null,
            activo: roleData.activo !== false,
        };
        const newId = Math.max(...mockRoles.map((r) => r.id), 0) + 1;
        const newRole = normalizeRoleFromDb({
            id: newId,
            ...cleanRoleData,
            creado_en: new Date().toISOString().split("T")[0],
            permisos_ids,
            usuarios_asignados: 0,
        });
        mockRoles.push(newRole);
        return newRole;
    },

    async updateRole(roleId, payload) {
        const { permisos_ids, ...roleData } = payload;
        if (isApiConfigured) {
            const updated = await api.put(`/roles/${roleId}`, { nombre: roleData.nombre, descripcion: roleData.descripcion, permisos_ids: permisos_ids ?? payload.permisosIds ?? [] });
            return normalizeRoleFromDb({ ...updated, id: updated.id_rol, activo: true });
        }
        const cleanRoleData = {
            nombre: roleData.nombre,
            descripcion: roleData.descripcion ?? null,
            activo: roleData.activo,
        };
        const idx = mockRoles.findIndex((r) => r.id === roleId);
        if (idx < 0) throw new Error("Rol no encontrado");
        const updated = normalizeRoleFromDb({
            ...mockRoles[idx],
            ...cleanRoleData,
            permisos_ids: permisos_ids ?? mockRoles[idx].permisosIds,
        });
        mockRoles[idx] = updated;
        return updated;
    },

    async deleteRole(roleId) {
        if (isApiConfigured) {
            return api.delete(`/roles/${roleId}`);
        }
        const idx = mockRoles.findIndex((r) => r.id === roleId);
        if (idx < 0) throw new Error("Rol no encontrado");
        mockRoles.splice(idx, 1);
        return { action: "deleted" };
    },

    async toggleRoleActivo(roleId) {
        if (isApiConfigured) {
            const role = (await api.get("/roles")).find((item) => Number(item.id_rol) === Number(roleId));
            if (!role) throw new Error("Rol no encontrado");
            const activo = !role.activo;
            await api.put(`/roles/${roleId}`, { activo });
            return activo;
        }
        const role = mockRoles.find((r) => r.id === roleId);
        if (!role) throw new Error("Rol no encontrado");
        const next = !(role.activo ?? role.status === "active");
        role.activo = next;
        if (role.status) delete role.status;
        return next;
    },

    getPermissionKeysByIds,
};
