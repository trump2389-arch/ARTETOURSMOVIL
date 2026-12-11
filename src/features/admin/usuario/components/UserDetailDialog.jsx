import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { userServices } from "../userServices";

export function UserDetailDialog({ open, onOpenChange, user }) {
    if (!user) return null;
    const fullName = userServices.getFullName(user);
    const rolesLabel =
        (user.roles || []).map((r) => r.nombre).filter(Boolean).join(", ") ||
        userServices.getRolesLabel(user) ||
        "Sin rol";

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[520px] max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Detalle del Usuario</DialogTitle>
                    <DialogDescription>Información en texto del usuario seleccionado</DialogDescription>
                </DialogHeader>

                <div className="space-y-2.5 py-3 text-sm leading-relaxed">
                    <p><span className="font-semibold">Nombre completo:</span> {fullName || "—"}</p>
                    <p><span className="font-semibold">Nombre:</span> {user.nombre ?? user.firstName ?? "—"}</p>
                    <p><span className="font-semibold">Apellido:</span> {user.apellido ?? user.lastName ?? "—"}</p>
                    <p><span className="font-semibold">Rol(es):</span> {rolesLabel}</p>
                    <p><span className="font-semibold">Estado:</span> {user.estado ?? user.status ?? "—"}</p>
                    <p><span className="font-semibold">Correo electrónico:</span> {user.correo ?? user.email ?? "—"}</p>
                    <p><span className="font-semibold">Teléfono:</span> {user.telefono ?? user.phone ?? "—"}</p>
                    <p><span className="font-semibold">Tipo de documento:</span> {user.tipo_documento || "CC"}</p>
                    <p><span className="font-semibold">Número de documento:</span> {user.cedula || "N/A"}</p>
                    <p><span className="font-semibold">Cargo:</span> {user.cargo || "N/A"}</p>
                    <p><span className="font-semibold">Área de trabajo:</span> {user.departamento ?? user.department ?? "N/A"}</p>
                    <p><span className="font-semibold">Dirección:</span> {user.direccion ?? user.address ?? "N/A"}</p>
                    <p><span className="font-semibold">Fecha de creación:</span> {user.creado_en ?? user.createdAt ?? "—"}</p>
                    <p><span className="font-semibold">Último acceso:</span> {user.ultimo_login ?? user.lastLogin ?? "N/A"}</p>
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
