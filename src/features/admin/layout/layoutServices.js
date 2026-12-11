import { TrendingUp, Users, Calendar, DollarSign } from "lucide-react";
export const kpiData = [
    {
        title: "Total Tours",
        value: "156",
        change: "+12%",
        trend: "up",
        icon: Calendar,
        color: "text-primary",
    },
    {
        title: "Tours Activos",
        value: "48",
        change: "+8%",
        trend: "up",
        icon: TrendingUp,
        color: "text-success",
    },
    {
        title: "Total Clientes",
        value: "2,840",
        change: "+23%",
        trend: "up",
        icon: Users,
        color: "text-secondary",
    },
    {
        title: "Ingresos Mes",
        value: "$48,560",
        change: "-5%",
        trend: "down",
        icon: DollarSign,
        color: "text-warning",
    },
];
export const salesData = [
    { month: "Ene", ventas: 4000, reservas: 2400 },
    { month: "Feb", ventas: 3000, reservas: 1398 },
    { month: "Mar", ventas: 2000, reservas: 9800 },
    { month: "Abr", ventas: 2780, reservas: 3908 },
    { month: "May", ventas: 1890, reservas: 4800 },
    { month: "Jun", ventas: 2390, reservas: 3800 },
];
export const toursData = [
    { name: "Comuna 13 Tour", value: 400 },
    { name: "City Tour", value: 300 },
    { name: "Pablo Escobar Tour", value: 200 },
    { name: "Food Tour", value: 150 },
];
export const PIE_CHART_COLORS = ["#2563eb", "#06b6d4", "#8b5cf6", "#22c55e"];
export const recentActivity = [
    {
        id: 1,
        action: "Nueva reserva",
        description: "Tour Comuna 13 - 4 personas",
        time: "Hace 5 min",
        type: "booking",
    },
    {
        id: 2,
        action: "Nuevo cliente",
        description: "María González registrada",
        time: "Hace 15 min",
        type: "user",
    },
    {
        id: 3,
        action: "Tour confirmado",
        description: "City Tour - Confirmado",
        time: "Hace 1 hora",
        type: "tour",
    },
    {
        id: 4,
        action: "Pago recibido",
        description: "$250 - Reserva #1234",
        time: "Hace 2 horas",
        type: "payment",
    },
];
export const upcomingTours = [
    {
        timeNumber: "10",
        timePeriod: "AM",
        tourName: "Comuna 13 Tour",
        people: 6,
        variant: "primary",
        badge: "default",
    },
    {
        timeNumber: "2",
        timePeriod: "PM",
        tourName: "City Tour",
        people: 4,
        variant: "muted",
        badge: "outline",
    },
    {
        timeNumber: "4",
        timePeriod: "PM",
        tourName: "Food Tour",
        people: 8,
        variant: "muted",
        badge: "outline",
    },
];
export const menuItems = [
    { icon: "LayoutDashboard", label: "Dashboard", href: "/admin/dashboard", roles: ["ADMINISTRADOR"], requiredPermissions: ["dashboard.read"] },
    { icon: "UserCheck", label: "Roles", href: "/admin/roles", roles: ["ADMINISTRADOR"], requiredPermissions: ["roles.read", "roles.create", "roles.update", "roles.delete"] },
    { icon: "Users", label: "Usuarios", href: "/admin/usuarios", roles: ["ADMINISTRADOR"], requiredPermissions: ["users.read", "users.create", "users.update", "users.deactivate"] },
    { icon: "Users", label: "Guías", href: "/admin/guias", roles: ["ADMINISTRADOR"], requiredPermissions: ["guides.read", "guides.create", "guides.update", "guides.approve"] },
    { icon: "FileText", label: "Categorías de Tours", href: "/admin/categorias", roles: ["ADMINISTRADOR"], requiredPermissions: ["categories.read", "categories.create", "categories.update", "categories.delete"] },
    { icon: "Calendar", label: "Tours", href: "/admin/tours", roles: ["ADMINISTRADOR"], requiredPermissions: ["tours.read", "tours.create", "tours.update", "tours.delete"] },
    { icon: "Calendar", label: "Salidas de Tours", href: "/admin/salidas", roles: ["ADMINISTRADOR"], requiredPermissions: ["departures.read", "departures.create", "departures.update", "departures.delete"] },
    { icon: "UserCheck", label: "Clientes", href: "/admin/clientes", roles: ["ADMINISTRADOR"], requiredPermissions: ["clients.read", "clients.create", "clients.update", "clients.delete"] },
    { icon: "FileText", label: "Reservas", href: "/admin/reservas", roles: ["ADMINISTRADOR"], requiredPermissions: ["bookings.read", "bookings.create", "bookings.update", "bookings.cancel"] },
    { icon: "FileText", label: "Ventas", href: "/admin/ventas", roles: ["ADMINISTRADOR"], requiredPermissions: ["sales.read", "sales.create", "sales.update", "sales.void"] },
    { icon: "FileText", label: "Abonos", href: "/admin/abonos", roles: ["ADMINISTRADOR"], requiredPermissions: ["payments.read", "payments.create", "payments.update", "payments.delete"] },
    { icon: "Settings", label: "Configuración", href: "/admin/configuracion", roles: ["ADMINISTRADOR"], requiredPermissions: ["settings.read", "settings.update"] },
];

export function normalizeUserRole(user) {
    const rawRole =
        user?.roles?.[0] ||
        user?.rol ||
        "TURISTA";
    const cleaned = String(rawRole)
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim()
        .toUpperCase();
    if (["ADMIN", "ADMINISTRADOR", "ADMINISTRATOR"].includes(cleaned)) return "ADMINISTRADOR";
    if (["GUIA", "GUIDE", "GUIA_TURISTICO"].includes(cleaned)) return "GUIA";
    if (["TURISTA", "TOURIST", "CLIENTE"].includes(cleaned)) return "TURISTA";
    return cleaned || "TURISTA";
}

export function userHasAnyPermission(user, requiredPermissions = []) {
    if (!user) return false;
    const activeRole = normalizeUserRole(user);
    if (activeRole === "ADMINISTRADOR") return true;
    const userPerms = new Set((user?.permisos || []).map((p) => String(p).toLowerCase()));
    return requiredPermissions.some((req) => userPerms.has(String(req).toLowerCase()));
}

export function getHomeRouteForRole(roleOrUser) {
    const isUserObj = typeof roleOrUser === "object" && roleOrUser !== null;
    const role = isUserObj ? normalizeUserRole(roleOrUser) : normalizeUserRole({ rol: roleOrUser });
    if (role === "ADMINISTRADOR") return "/admin/dashboard";
    if (role === "GUIA") return "/guia/dashboard";
    if (role === "TURISTA") return "/turista/inicio";
    if (isUserObj) {
        const accessibleItems = getMenuForRole(role, roleOrUser);
        if (accessibleItems.length > 0) return accessibleItems[0].href;
    }
    return "/admin/dashboard";
}

export function getMenuForRole(role, user = null) {
    const activeRole = String(role || "ADMINISTRADOR").toUpperCase();
    if (activeRole === "ADMINISTRADOR") return menuItems;
    if (activeRole === "GUIA" || activeRole === "TURISTA") {
        return menuItems.filter((item) => !item.roles || item.roles.includes(activeRole));
    }
    return menuItems.filter((item) => userHasAnyPermission(user, item.requiredPermissions || []));
}
