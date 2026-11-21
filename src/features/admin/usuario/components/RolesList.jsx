import { Shield, Users } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Button } from "@/shared/components/ui/button";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/shared/components/ui/table";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { ALL_PERMISSIONS, userServices } from "../userServices";

export const MODULE_LABELS = {
    users: "Usuarios",
    roles: "Roles",
    tours: "Tours",
    bookings: "Reservas",
    clients: "Clientes",
    sales: "Ventas",
    reports: "Reportes",
};
export const MODULE_ORDER = ["users", "roles", "tours", "bookings", "clients", "sales", "reports"];
export const ACTION_COLUMNS = [
    { key: "view", label: "Ver" },
    { key: "create", label: "Crear" },
    { key: "edit", label: "Editar" },
    { key: "delete", label: "Eliminar" },
    { key: "export", label: "Exportar" },
];

export function buildPermissionsMatrix() {
    const matrix = {};
    MODULE_ORDER.forEach((mod) => {
        matrix[mod] = { view: null, create: null, edit: null, delete: null, export: null };
    });
    ALL_PERMISSIONS.forEach((perm) => {
        const [mod, action] = perm.key.split(".");
        if (matrix[mod] && Object.prototype.hasOwnProperty.call(matrix[mod], action)) {
            matrix[mod][action] = perm.id;
        }
    });
    return MODULE_ORDER.map((mod) => ({
        moduleKey: mod,
        moduleLabel: MODULE_LABELS[mod] ?? mod,
        actions: matrix[mod],
    }));
}
export const PERMISSIONS_MATRIX = buildPermissionsMatrix();

export function RolesList({ roles }) {
    return (<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
      {roles.map((role) => (<Card key={role.id} className="border border-border">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="p-2 rounded-full bg-primary/10">
                <Shield className="h-6 w-6 text-primary"/>
              </div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Users className="h-4 w-4"/>
                {role.usuarios_asignados ?? role.usersCount} usuarios
              </div>
            </div>
            <CardTitle className="mt-2">{role.nombre}</CardTitle>
            <CardDescription>{role.descripcion}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2 mb-4">
              {userServices.getPermissionKeysByIds(role.permisosIds ?? role.permisos_ids ?? []).slice(0, 6).map((perm) => (<span key={perm} className="px-2 py-1 bg-muted text-xs rounded-full">
                  {perm}
                </span>))}
              {(role.permisosIds ?? role.permisos_ids ?? []).length > 6 && (<span className="px-2 py-1 bg-muted text-xs rounded-full">
                  +{(role.permisosIds ?? role.permisos_ids ?? []).length - 6} más
                </span>)}
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="flex-1">
                Editar
              </Button>
              <Button variant="ghost" size="sm" className="text-destructive">
                Eliminar
              </Button>
            </div>
          </CardContent>
        </Card>))}
    </div>);
}

const ROLE_PERMISSION_GROUPS = [
    {
        id: "admin",
        title: "Administrador",
        subtitle: "Administración general, usuarios, ventas y reportes",
        keys: [
            "gestionar_usuarios",
            "gestionar_roles",
            "gestionar_categorias",
            "gestionar_ventas",
            "gestionar_pagos",
            "gestionar_facturas",
            "gestionar_publicidad",
            "ver_reportes",
            "users.view", "users.create", "users.edit", "users.delete",
            "roles.view", "roles.create", "roles.edit", "roles.delete",
            "sales.view", "sales.create", "sales.edit", "sales.delete",
            "reports.view", "reports.export",
        ],
    },
    {
        id: "guia",
        title: "Guía",
        subtitle: "Operación de tours, salidas, fechas, cupos y grupos",
        keys: [
            "gestionar_guias",
            "gestionar_tours",
            "gestionar_salidas",
            "gestionar_reservas",
            "tours.view", "tours.create", "tours.edit", "tours.delete",
            "bookings.view", "bookings.edit", "bookings.delete",
        ],
    },
    {
        id: "turista",
        title: "Turista",
        subtitle: "Clientes, creación de reservas, reseñas y favoritos",
        keys: [
            "gestionar_turistas",
            "crear_reserva",
            "crear_resena",
            "gestionar_favoritos",
            "clients.view", "clients.create", "clients.edit", "clients.delete",
            "bookings.create",
        ],
    },
];

export function PermissionsTable({ selected, onToggle, onToggleGroup, disabled = false }) {
    const selectedIds = (selected || []).map((id) => Number(id));
    const assignedPermIds = new Set();

    const groups = ROLE_PERMISSION_GROUPS.map((group) => {
        const items = ALL_PERMISSIONS.filter((p) => group.keys.includes(String(p.key || "").toLowerCase()));
        items.forEach((p) => assignedPermIds.add(Number(p.id)));
        return { ...group, items };
    });

    const ungrouped = ALL_PERMISSIONS.filter((p) => !assignedPermIds.has(Number(p.id)));
    if (ungrouped.length > 0 && groups[0]) {
        groups[0].items = [...groups[0].items, ...ungrouped];
    }

    const handleGroupToggle = (groupItems) => {
        if (disabled) return;
        const groupIds = groupItems.map((p) => Number(p.id));
        const allSelected = groupIds.length > 0 && groupIds.every((id) => selectedIds.includes(id));
        if (typeof onToggleGroup === "function") {
            const nextIds = allSelected
                ? selectedIds.filter((id) => !groupIds.includes(id))
                : Array.from(new Set([...selectedIds, ...groupIds]));
            onToggleGroup(nextIds);
        } else if (typeof onToggle === "function") {
            groupIds.forEach((id) => {
                const isSelected = selectedIds.includes(id);
                if (allSelected && isSelected) onToggle(id);
                if (!allSelected && !isSelected) onToggle(id);
            });
        }
    };

    return (<div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-4">
      {groups.map((group) => {
        const groupIds = group.items.map((p) => Number(p.id));
        const selectedInGroup = groupIds.filter((id) => selectedIds.includes(id)).length;
        const allSelected = groupIds.length > 0 && selectedInGroup === groupIds.length;
        const someSelected = selectedInGroup > 0 && !allSelected;

        return (
          <div key={group.id} className="rounded-xl border bg-background shadow-sm flex flex-col overflow-hidden">
            <div className="p-3.5 border-b bg-muted/30 flex items-start justify-between gap-2">
              <label className="flex items-start gap-2.5 cursor-pointer select-none flex-1">
                <Checkbox
                  disabled={disabled || group.items.length === 0}
                  checked={allSelected ? true : someSelected ? "indeterminate" : false}
                  onCheckedChange={() => handleGroupToggle(group.items)}
                  className="mt-0.5"
                />
                <div>
                  <div className="font-semibold text-sm text-foreground flex items-center gap-2">
                    <span>Rol {group.title}</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5 leading-snug">{group.subtitle}</p>
                </div>
              </label>
              <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-primary/10 text-primary shrink-0">
                {selectedInGroup}/{group.items.length}
              </span>
            </div>
            <div className="p-2 divide-y divide-border/50 flex-1">
              {group.items.map((permission) => {
                const isChecked = selectedIds.includes(Number(permission.id));
                return (
                  <label
                    key={permission.id}
                    className={`flex items-center gap-3 px-2.5 py-2 rounded-lg cursor-pointer select-none transition-colors hover:bg-muted/40 ${isChecked ? "bg-primary/5" : ""}`}
                  >
                    <Checkbox
                      disabled={disabled}
                      aria-label={`Asignar permiso: ${permission.label}`}
                      checked={isChecked}
                      onCheckedChange={() => {
                        if (!disabled && typeof onToggle === "function") onToggle(permission.id);
                      }}
                    />
                    <span className={`text-sm leading-tight ${isChecked ? "font-medium text-foreground" : "text-muted-foreground"}`}>
                      {permission.label}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>);
}
