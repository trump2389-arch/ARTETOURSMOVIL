import { useMemo } from "react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { getPermissionsGroupedByModule } from "./RolesList";
import { ALL_PERMISSIONS, SYSTEM_PERMISSION_MODULES } from "../userServices";

function formatRoleDate(dateValue) {
    if (!dateValue) return "Sin fecha registrada";
    const parsed = new Date(dateValue);
    if (Number.isNaN(parsed.getTime())) return String(dateValue);
    return new Intl.DateTimeFormat("es-CO", {
        day: "2-digit",
        month: "long",
        year: "numeric",
    }).format(parsed);
}

function getAccessCoverageLabel(coverage) {
    if (coverage >= 1) return "Control total";
    if (coverage >= 0.65) return "Cobertura alta";
    if (coverage > 0) return "Cobertura parcial";
    return "Sin privilegios";
}

export function RoleDetailDialog({ open, onOpenChange, role }) {
    const selectedPermissionIds = (role?.permisosIds ?? role?.permisos_ids ?? []).map((id) => Number(id));
    const permissionsByModule = useMemo(() => {
        const grouped = getPermissionsGroupedByModule(ALL_PERMISSIONS);
        return grouped
            .map((mod) => {
                const activePerms = mod.items.filter((p) => selectedPermissionIds.includes(Number(p.id)));
                return {
                    moduleKey: mod.key,
                    moduleLabel: mod.label,
                    actions: activePerms,
                };
            })
            .filter((m) => m.actions.length > 0);
    }, [selectedPermissionIds]);

    if (!role) return null;

    const totalAvailablePermissions = ALL_PERMISSIONS.length;
    const totalAvailableModules = SYSTEM_PERMISSION_MODULES.length;
    const activeMatchingCount = ALL_PERMISSIONS.filter((p) =>
        selectedPermissionIds.includes(Number(p.id))
    ).length;
    const coverage =
        totalAvailablePermissions > 0 ? activeMatchingCount / totalAvailablePermissions : 0;
    const accessCoverageLabel = getAccessCoverageLabel(coverage);
    const assignedUsers = role?.usuarios_asignados ?? role?.usersCount ?? 0;
    const estadoTexto =
        typeof role.activo === "boolean"
            ? role.activo
                ? "Activo"
                : "Inactivo"
            : String(role.status ?? "Activo");

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[600px] max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Detalle del Rol</DialogTitle>
                    <DialogDescription>Información en texto del rol seleccionado y sus permisos por módulo</DialogDescription>
                </DialogHeader>

                <div className="space-y-3 py-3 text-sm leading-relaxed">
                    <p><span className="font-semibold">Nombre del rol:</span> {role.nombre || "—"}</p>
                    <p><span className="font-semibold">Descripción:</span> {role.descripcion || "Sin descripción registrada."}</p>
                    <p><span className="font-semibold">Estado:</span> {estadoTexto}</p>
                    <p><span className="font-semibold">Usuarios asignados:</span> {assignedUsers}</p>
                    <p><span className="font-semibold">Fecha de creación:</span> {formatRoleDate(role.creado_en ?? role.createdAt)}</p>
                    <p><span className="font-semibold">Nivel de acceso:</span> {accessCoverageLabel} ({Math.round(coverage * 100)}%)</p>
                    <p><span className="font-semibold">Permisos activos:</span> {activeMatchingCount} de {totalAvailablePermissions}</p>
                    <p><span className="font-semibold">Módulos con acceso:</span> {permissionsByModule.length} de {totalAvailableModules}</p>

                    <div className="border-t pt-3 space-y-2">
                        <p className="font-semibold">Permisos asignados por módulo:</p>
                        {permissionsByModule.length === 0 ? (
                            <p className="text-muted-foreground">Sin permisos asignados.</p>
                        ) : (
                            permissionsByModule.map((mod) => (
                                <p key={mod.moduleKey}>
                                    <span className="font-medium">{mod.moduleLabel} ({mod.actions.length}):</span>{" "}
                                    {mod.actions.map((a) => a.label).join(", ")}
                                </p>
                            ))
                        )}
                    </div>
                </div>

                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>
                        Cerrar
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
