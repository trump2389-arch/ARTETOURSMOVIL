import { Eye, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/shared/components/ui/table";

import { StatusBadge } from "@/features/admin/components/StatusBadge";
import { EmptyState } from "@/features/admin/components/EmptyState";
import { FloatingTruncatedText } from "@/shared/components/ui/floating-text";

const activoMap = {
    true: { label: "Activa", variant: "default" },
    false: { label: "Inactiva", variant: "secondary" },
};

export function TourTypesTableFull({
    items,
    onDetail,
    onEdit,
    onDelete,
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
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>#</TableHead>
                    <SortableHeader field="nombre">Categoría</SortableHeader>
                    <SortableHeader field="activo">Estado</SortableHeader>
                    <TableHead>Acciones</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {items.length === 0 ? (
                    <EmptyState
                        message="No se encontraron categorías de tour"
                        colSpan={4}
                    />
                ) : (
                    items.map((c, index) => (
                        <TableRow key={c.id_categoria ?? c.id}>
                            <TableCell className="font-mono text-xs text-muted-foreground">
                                #{startIndex + index + 1}
                            </TableCell>
                            <TableCell className="max-w-[340px]">
                                <div className="font-medium truncate">
                                    {c.nombre ?? c.name}
                                </div>
                                <FloatingTruncatedText
                                    text={c.descripcion ?? c.description ?? ""}
                                    title={`Descripción · ${c.nombre ?? c.name}`}
                                    maxChars={55}
                                    className="max-w-[320px]"
                                />
                            </TableCell>
                            <TableCell>
                                <StatusBadge
                                    status={
                                        c.activo !== undefined
                                            ? String(c.activo)
                                            : c.active !== undefined
                                              ? String(c.active)
                                              : "true"
                                    }
                                    map={activoMap}
                                />
                            </TableCell>
                            <TableCell>
                                <div className="flex gap-2">
                                    {onDetail && (
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => onDetail(c)}
                                            style={{ color: "#ff9500" }}
                                            title="Ver detalle"
                                        >
                                            <Eye className="h-4 w-4" />
                                        </Button>
                                    )}
                                    {onEdit && (
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => onEdit(c)}
                                            style={{ color: "#0d47a1" }}
                                            title="Editar"
                                        >
                                            <Pencil className="h-4 w-4" />
                                        </Button>
                                    )}
                                    {onDelete && c.puede_eliminar !== false && (
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => onDelete(c)}
                                            style={{ color: "#c62828" }}
                                            title="Eliminar"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    )}
                                </div>
                            </TableCell>
                        </TableRow>
                    ))
                )}
            </TableBody>
        </Table>
    );
}
