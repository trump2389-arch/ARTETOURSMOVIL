import { Eye, Pencil, Trash2, Power, MapPin, Lock, LockOpen } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";

import { StatusBadge, clientStatusMap } from "@/features/admin/components/StatusBadge";
import { EmptyState } from "@/features/admin/components/EmptyState";
import { Avatar, AvatarFallback } from "@/shared/components/ui/avatar";
import { clientServices } from "@/features/admin/clientes/clientServices";
export function ClientsTableFull({
    items,
    onDetail,
    onEdit,
    onDelete,
    onToggleStatus,
    sortField,
    onSort,
    getSortIcon,
    totalItems,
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
        <Table className="min-w-[920px]">
            <TableHeader>
                <TableRow>
                    <TableHead>#</TableHead>
                    <SortableHeader field="name">Cliente</SortableHeader>
                    <SortableHeader field="numero_documento">Documento</SortableHeader>
                    <TableHead>Contacto</TableHead>
                    <TableHead>Ubicación</TableHead>
                    <SortableHeader field="status">Estado</SortableHeader>
                    <SortableHeader field="bookings">Reservas</SortableHeader>
                    <SortableHeader field="totalSpent">Gasto Total</SortableHeader>
                    <TableHead>Acciones</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {items.length === 0 ? (
                    <EmptyState message="No se encontraron clientes" colSpan={9} />
                ) : (
                    items.map((c, index) => {
                        const ubicacion = [c.ciudad_residencia, c.pais_residencia].filter(Boolean).join(", ");
                        return (
                            <TableRow key={c.id_turista ?? c.id}>
                                <TableCell className="font-mono text-xs text-muted-foreground">
                                    #{startIndex + index + 1}
                                </TableCell>
                                <TableCell>
                                    <div className="flex items-center gap-3">
                                        <Avatar className="h-9 w-9">
                                            <AvatarFallback className="bg-primary text-primary-foreground">
                                                {clientServices.initials(c.name || c.nombre)}
                                            </AvatarFallback>
                                        </Avatar>
                                        <div>
                                            <div className="font-medium">{c.name || c.nombre || "Sin nombre"}</div>
                                            <div className="text-xs text-muted-foreground">
                                                {c.nacionalidad || "Nacionalidad no especificada"}
                                            </div>
                                        </div>
                                    </div>
                                </TableCell>
                                <TableCell>
                                    <div className="font-medium">{c.tipo_documento || "—"}</div>
                                    <div className="text-xs text-muted-foreground font-mono">
                                        {c.numero_documento || "Sin documento"}
                                    </div>
                                </TableCell>
                                <TableCell>
                                    <div className="max-w-[220px] truncate text-sm">{c.email || c.correo || "—"}</div>
                                    <div className="text-xs text-muted-foreground">{c.phone || c.telefono || "Sin teléfono"}</div>
                                </TableCell>
                                <TableCell>
                                    {ubicacion ? (
                                        <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                                            <MapPin className="h-3.5 w-3.5 shrink-0 text-primary/70" />
                                            <span className="truncate max-w-[160px]">{ubicacion}</span>
                                        </div>
                                    ) : (
                                        <span className="text-xs text-muted-foreground">—</span>
                                    )}
                                </TableCell>
                                <TableCell>
                                    <StatusBadge status={c.estado ?? c.status} map={clientStatusMap} />
                                </TableCell>
                                <TableCell className="text-center font-medium">
                                    {Number(c.bookings ?? 0).toLocaleString("es-CO")}
                                </TableCell>
                                <TableCell className="font-semibold">
                                    ${Number(c.totalSpent ?? 0).toLocaleString("es-CO")}
                                </TableCell>
                                <TableCell>
                                    <div className="flex gap-1">
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => onDetail(c)}
                                            style={{ color: "#ff9500" }}
                                            title="Ver detalle"
                                        >
                                            <Eye className="h-4 w-4" />
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => onEdit(c)}
                                            style={{ color: "#0d47a1" }}
                                            title="Editar cliente"
                                        >
                                            <Pencil className="h-4 w-4" />
                                        </Button>
                                        {(c.estado ?? c.status) === "BLOQUEADO" ? (
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => onToggleStatus(c, "ACTIVO")}
                                                style={{ color: "#15803d" }}
                                                title="Desbloquear cliente"
                                                aria-label="Desbloquear cliente"
                                            >
                                                <LockOpen className="h-4 w-4" />
                                            </Button>
                                        ) : (
                                            <>
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => onToggleStatus(c)}
                                                    style={{ color: "#1b5e20" }}
                                                    title={(c.estado ?? c.status) === "ACTIVO" ? "Desactivar cliente" : "Activar cliente"}
                                                >
                                                    <Power className="h-4 w-4" />
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => onToggleStatus(c, "BLOQUEADO")}
                                                    style={{ color: "#d97706" }}
                                                    title="Bloquear cliente"
                                                >
                                                    <Lock className="h-4 w-4" />
                                                </Button>
                                            </>
                                        )}
                                        {c.puede_eliminar !== false && Number(c.bookings ?? 0) === 0 && (
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => onDelete(c)}
                                                style={{ color: "#c62828" }}
                                                title="Eliminar cliente"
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
