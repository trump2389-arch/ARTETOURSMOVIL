import { Shield, Users, CheckSquare, Square, Layers } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Badge } from "@/shared/components/ui/badge";
import { ALL_PERMISSIONS, SYSTEM_PERMISSION_MODULES, userServices } from "../userServices";

export const MODULE_LABELS = Object.fromEntries(
    SYSTEM_PERMISSION_MODULES.map((m) => [m.key, m.label])
);
export const MODULE_ORDER = SYSTEM_PERMISSION_MODULES.map((m) => m.key);
export const ACTION_COLUMNS = [
    { key: "read", label: "Consultar" },
    { key: "create", label: "Crear" },
    { key: "update", label: "Editar" },
    { key: "delete", label: "Eliminar / Estado" },
    { key: "export", label: "Exportar" },
];

export function getPermissionsGroupedByModule(permissionsList = ALL_PERMISSIONS) {
    return SYSTEM_PERMISSION_MODULES.map((mod) => {
        const items = permissionsList.filter(
            (p) =>
                p.moduleKey === mod.key ||
                String(p.key || "").startsWith(`${mod.key}.`) ||
                (mod.key === "dashboard" && String(p.key || "").startsWith("reports."))
        );
        return {
            ...mod,
            items,
        };
    }).filter((group) => group.items.length > 0);
}

export function buildPermissionsMatrix() {
    const groups = getPermissionsGroupedByModule(ALL_PERMISSIONS);
    return groups.map((group) => {
        const actions = { read: null, create: null, update: null, delete: null, export: null };
        group.items.forEach((perm) => {
            const [, rawAction] = String(perm.key || "").split(".");
            if (rawAction === "read" || rawAction === "view") actions.read = perm.id;
            else if (rawAction === "create") actions.create = perm.id;
            else if (rawAction === "update" || rawAction === "edit") actions.update = perm.id;
            else if (["delete", "deactivate", "cancel", "void", "approve"].includes(rawAction)) actions.delete = perm.id;
            else if (rawAction === "export") actions.export = perm.id;
        });
        return {
            moduleKey: group.key,
            moduleLabel: group.label,
            moduleDescription: group.description,
            items: group.items,
            actions,
        };
    });
}
export const PERMISSIONS_MATRIX = buildPermissionsMatrix();

export const ROLE_PERMISSION_TEMPLATES = [
    {
        id: "NONE",
        label: "Personalizado (En blanco)",
        description: "Inicia sin permisos marcados para seleccionarlos manualmente módulo por módulo.",
        matchKeys: () => false,
    },
    {
        id: "COORDINADOR",
        label: "Plantilla Coordinador Operativo",
        description: "Consultar usuarios, gestionar tours, salidas y reservas, y consultar ventas.",
        matchKeys: (key) =>
            [
                "dashboard.read",
                "users.read",
                "guides.read",
                "categories.read",
                "tours.read",
                "tours.update",
                "departures.read",
                "departures.create",
                "departures.update",
                "clients.read",
                "bookings.read",
                "bookings.create",
                "bookings.update",
                "sales.read",
            ].includes(key),
    },
    {
        id: "GUIA",
        label: "Plantilla Guía Turístico",
        description: "Consultar tours, salidas asignadas, clientes y actualizar estado/asistencia.",
        matchKeys: (key) =>
            [
                "tours.read",
                "departures.read",
                "departures.update",
                "clients.read",
                "bookings.read",
                "bookings.update",
                "settings.read",
            ].includes(key),
    },
    {
        id: "TURISTA",
        label: "Plantilla Turista / Cliente",
        description: "Explorar catálogo de tours, crear y consultar sus propias reservas y pagos.",
        matchKeys: (key) =>
            [
                "tours.read",
                "departures.read",
                "bookings.read",
                "bookings.create",
                "bookings.cancel",
                "payments.read",
                "settings.read",
            ].includes(key),
    },
    {
        id: "ADMINISTRADOR",
        label: "Plantilla Acceso Total (Todos los módulos)",
        description: "Marca todos los permisos de todos los módulos del sistema.",
        matchKeys: () => true,
    },
];

export function getTemplatePermissionIds(templateId, permissionsList = ALL_PERMISSIONS) {
    const tpl = ROLE_PERMISSION_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return [];
    return permissionsList
        .filter((p) => tpl.matchKeys(String(p.key || "").toLowerCase()))
        .map((p) => Number(p.id));
}

export function RolesList({ roles }) {
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {roles.map((role) => (
                <Card key={role.id} className="border border-border">
                    <CardHeader>
                        <div className="flex items-center justify-between">
                            <div className="p-2 rounded-full bg-primary/10">
                                <Shield className="h-6 w-6 text-primary" />
                            </div>
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                <Users className="h-4 w-4" />
                                {role.usuarios_asignados ?? role.usersCount} usuarios
                            </div>
                        </div>
                        <CardTitle className="mt-2">{role.nombre}</CardTitle>
                        <CardDescription>{role.descripcion}</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="flex flex-wrap gap-2 mb-4">
                            {userServices
                                .getPermissionKeysByIds(role.permisosIds ?? role.permisos_ids ?? [])
                                .slice(0, 6)
                                .map((perm) => (
                                    <span key={perm} className="px-2 py-1 bg-muted text-xs rounded-full">
                                        {perm}
                                    </span>
                                ))}
                            {(role.permisosIds ?? role.permisos_ids ?? []).length > 6 && (
                                <span className="px-2 py-1 bg-muted text-xs rounded-full">
                                    +{(role.permisosIds ?? role.permisos_ids ?? []).length - 6} más
                                </span>
                            )}
                        </div>
                    </CardContent>
                </Card>
            ))}
        </div>
    );
}

export function PermissionsTable({ selected, onToggle, onToggleGroup, disabled = false }) {
    const selectedIds = Array.from(
        new Set((selected || []).map((id) => Number(id)).filter((id) => Number.isFinite(id) && id > 0))
    );
    const modules = getPermissionsGroupedByModule(ALL_PERMISSIONS);
    const allSystemIds = modules.flatMap((m) => m.items.map((p) => Number(p.id)));
    const totalSelected = allSystemIds.filter((id) => selectedIds.includes(id)).length;
    const allSystemSelected = allSystemIds.length > 0 && totalSelected === allSystemIds.length;

    const handleModuleToggle = (moduleItems) => {
        if (disabled) return;
        const moduleIds = moduleItems.map((p) => Number(p.id));
        const allModuleSelected = moduleIds.length > 0 && moduleIds.every((id) => selectedIds.includes(id));
        if (typeof onToggleGroup === "function") {
            const nextIds = allModuleSelected
                ? selectedIds.filter((id) => !moduleIds.includes(id))
                : Array.from(new Set([...selectedIds, ...moduleIds]));
            onToggleGroup(nextIds);
        } else if (typeof onToggle === "function") {
            moduleIds.forEach((id) => {
                const isSelected = selectedIds.includes(id);
                if (allModuleSelected && isSelected) onToggle(id);
                if (!allModuleSelected && !isSelected) onToggle(id);
            });
        }
    };

    const handleSelectAllSystem = () => {
        if (disabled || typeof onToggleGroup !== "function") return;
        if (allSystemSelected) {
            onToggleGroup([]);
        } else {
            onToggleGroup(Array.from(new Set(allSystemIds)));
        }
    };

    if (modules.length === 0) {
        return (
            <div className="p-8 text-center text-sm text-muted-foreground">
                No se encontraron permisos disponibles en el catálogo del sistema.
            </div>
        );
    }

    return (
        <div className="space-y-4 p-4">
            {/* Barra superior de resumen general y selección rápida */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3">
                <div className="flex items-center gap-2.5">
                    <Layers className="h-5 w-5 text-primary shrink-0" />
                    <div>
                        <p className="text-sm font-semibold text-foreground">
                            Catálogo de Permisos por Módulo de ArteTours
                        </p>
                        <p className="text-xs text-muted-foreground">
                            Marca el checkbox de un módulo para seleccionar todos sus permisos o elige acciones individuales.
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <Badge variant="default" className="px-3 py-1 text-xs font-semibold">
                        {totalSelected} de {allSystemIds.length} permisos seleccionados
                    </Badge>
                    {typeof onToggleGroup === "function" && (
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={disabled}
                            onClick={handleSelectAllSystem}
                            className="h-8 text-xs gap-1.5"
                        >
                            {allSystemSelected ? (
                                <>
                                    <Square className="h-3.5 w-3.5" />
                                    Desmarcar todos
                                </>
                            ) : (
                                <>
                                    <CheckSquare className="h-3.5 w-3.5" />
                                    Seleccionar todos
                                </>
                            )}
                        </Button>
                    )}
                </div>
            </div>

            {/* Cuadrícula de los 12 módulos reales con sus checkboxes individuales */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {modules.map((mod) => {
                    const moduleIds = mod.items.map((p) => Number(p.id));
                    const selectedInModule = moduleIds.filter((id) => selectedIds.includes(id)).length;
                    const allSelected = moduleIds.length > 0 && selectedInModule === moduleIds.length;
                    const someSelected = selectedInModule > 0 && !allSelected;

                    return (
                        <div
                            key={mod.key}
                            className={`rounded-xl border transition-all flex flex-col overflow-hidden bg-background shadow-sm ${
                                selectedInModule > 0 ? "border-primary/40" : "border-border"
                            }`}
                        >
                            {/* Cabecera del módulo con checkbox principal (soporta estado indeterminado) y contador */}
                            <div className="p-3.5 border-b bg-muted/30 flex items-start justify-between gap-3">
                                <label className="flex items-start gap-2.5 cursor-pointer select-none flex-1">
                                    <Checkbox
                                        disabled={disabled || mod.items.length === 0}
                                        checked={allSelected ? true : someSelected ? "indeterminate" : false}
                                        onCheckedChange={() => handleModuleToggle(mod.items)}
                                        aria-label={`Seleccionar todos los permisos de ${mod.label}`}
                                        className="mt-0.5"
                                    />
                                    <div className="space-y-0.5">
                                        <div className="font-semibold text-sm text-foreground">
                                            Módulo: {mod.label}
                                        </div>
                                        <p className="text-xs text-muted-foreground leading-snug">
                                            {mod.description}
                                        </p>
                                        <span className="inline-block text-[11px] font-medium text-primary pt-0.5">
                                            {allSelected
                                                ? "Todos los permisos seleccionados"
                                                : "Seleccionar todos los permisos del módulo"}
                                        </span>
                                    </div>
                                </label>
                                <span
                                    className={`text-xs font-semibold px-2.5 py-0.5 rounded-full shrink-0 ${
                                        selectedInModule > 0
                                            ? "bg-primary text-primary-foreground"
                                            : "bg-muted text-muted-foreground"
                                    }`}
                                >
                                    {selectedInModule}/{mod.items.length}
                                </span>
                            </div>

                            {/* Lista de permisos individuales del módulo */}
                            <div className="p-2 divide-y divide-border/50 flex-1">
                                {mod.items.map((permission) => {
                                    const isChecked = selectedIds.includes(Number(permission.id));
                                    return (
                                        <label
                                            key={permission.id}
                                            className={`flex items-start gap-3 px-2.5 py-2 rounded-lg cursor-pointer select-none transition-colors hover:bg-muted/40 ${
                                                isChecked ? "bg-primary/5" : ""
                                            }`}
                                        >
                                            <Checkbox
                                                disabled={disabled}
                                                aria-label={`Asignar permiso: ${permission.label}`}
                                                checked={isChecked}
                                                onCheckedChange={() => {
                                                    if (!disabled && typeof onToggle === "function") {
                                                        onToggle(Number(permission.id));
                                                    }
                                                }}
                                                className="mt-0.5"
                                            />
                                            <div className="flex-1 min-w-0">
                                                <span
                                                    className={`text-sm leading-tight block ${
                                                        isChecked
                                                            ? "font-medium text-foreground"
                                                            : "text-muted-foreground"
                                                    }`}
                                                >
                                                    {permission.label}
                                                </span>
                                            </div>
                                        </label>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
