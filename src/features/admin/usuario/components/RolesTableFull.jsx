import { Eye, Pencil, Trash2, Power } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { StatusBadge, roleActivoMap, userStatusMap } from "@/features/admin/components/StatusBadge";
import { EmptyState } from "@/features/admin/components/EmptyState";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/shared/components/ui/hover-card";
import { FloatingTruncatedText } from "@/shared/components/ui/floating-text";
import { ALL_PERMISSIONS } from "../userServices";
import { getPermissionsGroupedByModule } from "./RolesList";

const PROTECTED_ROLE_NAMES = new Set(["ADMINISTRADOR", "GUIA", "TURISTA"]);

function RolePermissionsFloatingText({ role }) {
    const selectedIds = (role.permisosIds ?? role.permisos_ids ?? []).map(Number);
    const groupedModules = getPermissionsGroupedByModule(ALL_PERMISSIONS)
        .map((mod) => ({
            key: mod.key,
            label: mod.label,
            perms: mod.items.filter((p) => selectedIds.includes(Number(p.id))),
        }))
        .filter((mod) => mod.perms.length > 0);

    const totalCount = groupedModules.reduce((acc, m) => acc + m.perms.length, 0);

    if (totalCount === 0) {
        return (
            <span className="text-xs text-muted-foreground italic">
                Sin permisos asignados
            </span>
        );
    }

    const previewLabels = groupedModules
        .flatMap((m) => m.perms.map((p) => p.label))
        .slice(0, 2);

    return (
        <HoverCard openDelay={120} closeDelay={100}>
            <HoverCardTrigger asChild>
                <button
                    type="button"
                    className="group text-left inline-flex flex-col gap-0.5 max-w-[260px] cursor-pointer focus:outline-none"
                >
                    <span className="text-sm font-medium text-primary underline decoration-primary/40 underline-offset-4 group-hover:decoration-primary transition-colors">
                        {totalCount} {totalCount === 1 ? "permiso activo" : "permisos activos"} ({groupedModules.length} {groupedModules.length === 1 ? "módulo" : "módulos"})
                    </span>
                    <span className="text-xs text-muted-foreground truncate w-full">
                        {previewLabels.join(" · ")}
                        {totalCount > 2 ? ` y ${totalCount - 2} más...` : ""}
                    </span>
                </button>
            </HoverCardTrigger>
            <HoverCardContent
                align="start"
                side="bottom"
                className="w-96 max-h-80 overflow-y-auto p-4 shadow-xl border-primary/20"
            >
                <div className="space-y-2.5 text-xs leading-relaxed">
                    <div className="border-b pb-2">
                        <p className="font-semibold text-sm text-foreground">
                            Permisos de {role.nombre}
                        </p>
                        <p className="text-muted-foreground">
                            {totalCount} permisos asignados en {groupedModules.length} módulos
                        </p>
                    </div>
                    <div className="space-y-2">
                        {groupedModules.map((mod) => (
                            <p key={mod.key} className="text-foreground">
                                <span className="font-semibold text-primary">{mod.label}:</span>{" "}
                                <span className="text-muted-foreground">
                                    {mod.perms.map((p) => p.label).join(", ")}.
                                </span>
                            </p>
                        ))}
                    </div>
                </div>
            </HoverCardContent>
        </HoverCard>
    );
}

export function RolesTableFull({
    items,
    onDetail,
    onEdit,
    onDelete,
    onToggleStatus,
    sortField,
    onSort,
    getSortIcon,
    startIndex = 0,
}) {
    const SortableHeader = ({ field, children }) => (
        <TableHead onClick={() => onSort(field)} className="cursor-pointer select-none">
            <div className="flex items-center">
                {children}
                {getSortIcon(field)}
            </div>
        </TableHead>
    );

    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>#</TableHead>
                    <SortableHeader field="nombre">Nombre Rol</SortableHeader>
                    <TableHead>Descripción</TableHead>
                    <TableHead>Permisos</TableHead>
                    <SortableHeader field="usuarios_asignados">Usuarios Asignados</SortableHeader>
                    <SortableHeader field="activo">Estado</SortableHeader>
                    <TableHead>Acciones</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {items.length === 0 ? (
                    <EmptyState message="No se encontraron roles" colSpan={7} />
                ) : (
                    items.map((role, index) => {
                        const activo = typeof role.activo === "boolean" ? role.activo : role.status === "active";
                        const roleName = String(role.nombre ?? role.name ?? "")
                            .normalize("NFD")
                            .replace(/[\u0300-\u036f]/g, "")
                            .trim()
                            .toUpperCase();
                        const assignedUsers = Number(role.usuarios_asignados ?? role.usersCount ?? 0);
                        const canDelete = !PROTECTED_ROLE_NAMES.has(roleName) && assignedUsers === 0;

                        return (
                            <TableRow key={role.id}>
                                <TableCell className="font-mono text-xs text-muted-foreground">#{startIndex + index + 1}</TableCell>
                                <TableCell>
                                    <div className="font-medium">{role.nombre}</div>
                                </TableCell>
                                <TableCell className="max-w-[240px]">
                                    <FloatingTruncatedText
                                        text={role.descripcion}
                                        title={`Descripción · ${role.nombre}`}
                                        maxChars={38}
                                        className="max-w-[220px] text-sm"
                                        emptyText="—"
                                    />
                                </TableCell>
                                <TableCell>
                                    <RolePermissionsFloatingText role={role} />
                                </TableCell>
                                <TableCell>
                                    <div className="flex items-center gap-2">
                                        <span className="font-medium">
                                            {role.usuarios_asignados ?? role.usersCount ?? 0}
                                        </span>
                                        <span className="text-xs text-muted-foreground">usuarios</span>
                                    </div>
                                </TableCell>
                                <TableCell>
                                    {typeof role.activo === "boolean" ? (
                                        <StatusBadge status={role.activo} map={roleActivoMap} />
                                    ) : (
                                        <StatusBadge status={role.status} map={userStatusMap} />
                                    )}
                                </TableCell>
                                <TableCell>
                                    <div className="flex gap-2">
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => onDetail(role)}
                                            style={{ color: "#ff9500" }}
                                            title="Ver detalle"
                                        >
                                            <Eye className="h-4 w-4" />
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => onEdit(role)}
                                            style={{ color: "#0d47a1" }}
                                            title="Editar rol y permisos"
                                        >
                                            <Pencil className="h-4 w-4" />
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => onToggleStatus(role)}
                                            style={{ color: "#1b5e20" }}
                                            title={activo ? "Desactivar" : "Activar"}
                                        >
                                            <Power className="h-4 w-4" />
                                        </Button>
                                        {canDelete && (
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => onDelete(role)}
                                                style={{ color: "#c62828" }}
                                                title="Eliminar"
                                                aria-label={`Eliminar rol ${role.nombre}`}
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        )}
                                    </div>
                                </TableCell>
                            </TableRow>
                        );
                    })
                )}
            </TableBody>
        </Table>
    );
}
