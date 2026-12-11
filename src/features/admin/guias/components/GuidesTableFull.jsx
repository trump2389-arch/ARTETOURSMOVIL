import { Eye, Pencil, Trash2, Power, Star, CheckCircle2, XCircle, Lock, LockOpen } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/shared/components/ui/table";

import { StatusBadge, estadoUsuarioMap } from "@/features/admin/components/StatusBadge";
import { EmptyState } from "@/features/admin/components/EmptyState";
import { guideServices, IDIOMA_OPTIONS } from "../guideServices";

export function GuidesTableFull({
    items,
    onDetail,
    onEdit,
    onDelete,
    onToggleActivo,
    onToggleDisponibilidad,
    onApprove,
    onReject,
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

    const obtenerIdiomas = (guia) => {
        return (guia.idiomas ?? [])
            .map((i) => {
                const nombre = IDIOMA_OPTIONS.find((o) => o.value === i.id_idioma)?.label ?? "";
                return nombre ? `${nombre} (${i.nivel ?? ""})` : "";
            })
            .filter(Boolean)
            .join(", ");
    };

    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>#</TableHead>
                    <SortableHeader field="firstName">Nombre</SortableHeader>
                    <SortableHeader field="correo">Email</SortableHeader>
                    <SortableHeader field="especialidad">Especialidad</SortableHeader>
                    <SortableHeader field="toursCount">Tours</SortableHeader>
                    <SortableHeader field="rating">Rating</SortableHeader>
                    <SortableHeader field="estado">Estado</SortableHeader>
                    <SortableHeader field="joinedAt">Ingreso</SortableHeader>
                    <TableHead>Acciones</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {items.length === 0 ? (
                    <EmptyState message="No se encontraron guías" colSpan={9} />
                ) : (
                    items.map((guide, index) => {
                        const stars = guideServices.stars(guide.rating);
                        const id = guide.id_guia ?? guide.id_usuario;
                        return (
                            <TableRow key={id}>
                                <TableCell className="font-mono text-xs text-muted-foreground">
                                    #{startIndex + index + 1}
                                </TableCell>
                                <TableCell>
                                    <div className="font-medium">
                                        {(guide.firstName ?? "") +
                                            " " +
                                            (guide.lastName ?? "")}
                                    </div>
                                    <div className="text-xs text-muted-foreground">
                                        {obtenerIdiomas(guide) || "Sin idiomas"}
                                    </div>
                                </TableCell>
                                <TableCell>{guide.correo}</TableCell>
                                <TableCell className="max-w-[220px] truncate">
                                    {guide.especialidad || "—"}
                                </TableCell>
                                <TableCell>{guide.toursCount}</TableCell>
                                <TableCell>
                                    <div className="flex items-center gap-1">
                                        <Star className="h-4 w-4 text-warning fill-warning" />
                                        <span className="font-semibold">{guide.rating}</span>
                                        <span className="text-xs text-muted-foreground">
                                            ({stars.filled}/5)
                                        </span>
                                    </div>
                                </TableCell>
                                <TableCell>
                                    <div className="flex flex-col gap-1 items-start">
                                        <StatusBadge
                                            status={guide.estado}
                                            map={estadoUsuarioMap}
                                        />
                                        {String(guide.estado_aprobacion || "APROBADO").toUpperCase() === "PENDIENTE" && (
                                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 border border-amber-500/30">
                                                Pendiente de aprobación
                                            </span>
                                        )}
                                        {String(guide.estado_aprobacion || "").toUpperCase() === "RECHAZADO" && (
                                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-destructive/15 text-destructive border border-destructive/30">
                                                Solicitud rechazada
                                            </span>
                                        )}
                                    </div>
                                </TableCell>
                                <TableCell>{guide.joinedAt}</TableCell>
                                <TableCell>
                                    <div className="flex gap-1 items-center">
                                        {String(guide.estado_aprobacion || "APROBADO").toUpperCase() === "PENDIENTE" && onApprove && (
                                            <>
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => onApprove(guide)}
                                                    className="text-emerald-600 hover:text-emerald-700"
                                                    title="Aprobar guía pendiente"
                                                >
                                                    <CheckCircle2 className="h-4 w-4" />
                                                </Button>
                                                {onReject && (
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => onReject(guide)}
                                                        className="text-destructive"
                                                        title="Rechazar solicitud"
                                                    >
                                                        <XCircle className="h-4 w-4" />
                                                    </Button>
                                                )}
                                            </>
                                        )}
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => onDetail(guide)}
                                            style={{ color: "#ff9500" }}
                                            title="Ver detalle"
                                        >
                                            <Eye className="h-4 w-4" />
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => onEdit(guide)}
                                            style={{ color: "#0d47a1" }}
                                            title="Editar"
                                        >
                                            <Pencil className="h-4 w-4" />
                                        </Button>
                                        {guide.estado === "BLOQUEADO" ? (
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => onToggleActivo(guide, "ACTIVO")}
                                                style={{ color: "#15803d" }}
                                                title="Desbloquear guía"
                                                aria-label="Desbloquear guía"
                                            >
                                                <LockOpen className="h-4 w-4" />
                                            </Button>
                                        ) : (
                                            <>
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => onToggleActivo(guide)}
                                                    style={{ color: "#1b5e20" }}
                                                    title={guide.activo ? "Desactivar guía" : "Activar guía"}
                                                >
                                                    <Power className="h-4 w-4" />
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => onToggleActivo(guide, "BLOQUEADO")}
                                                    style={{ color: "#d97706" }}
                                                    title="Bloquear guía"
                                                >
                                                    <Lock className="h-4 w-4" />
                                                </Button>
                                            </>
                                        )}
                                        {guide.puede_eliminar !== false && Number(guide.toursCount ?? 0) === 0 && (
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => onDelete(guide)}
                                                style={{ color: "#c62828" }}
                                                title="Eliminar"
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
