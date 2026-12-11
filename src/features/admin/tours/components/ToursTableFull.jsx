import { Copy, Eye, Pencil, Trash2, Power } from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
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
import { mockCategoriasTour } from "../tourServices";
import { ESTADO_TOUR_OPTIONS } from "@/shared/constants/dbEnums";

const tourStatusMap = ESTADO_TOUR_OPTIONS.reduce((acc, opt) => {
    acc[opt.value] = { label: opt.label, variant: opt.value === "ACTIVO" ? "success" : opt.value === "INACTIVO" ? "destructive" : "secondary" };
    return acc;
}, {});

function getCategoriaNombre(tour, categories = mockCategoriasTour) {
    if (tour?.categoria_nombre) return tour.categoria_nombre;
    const id_categoria = tour?.id_categoria;
    if (!id_categoria) return null;
    const target = Number(id_categoria);
    const list = Array.isArray(categories) && categories.length > 0 ? categories : mockCategoriasTour;
    const cat = list.find((c) => Number(c.id_categoria ?? c.id) === target);
    return cat ? cat.nombre : null;
}

export function ToursTableFull({
    items,
    categories = mockCategoriasTour,
    onDetail,
    onEdit,
    onDelete,
    onToggleStatus,
    onDuplicate,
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
                    <SortableHeader field="nombre">Nombre</SortableHeader>
                    <SortableHeader field="id_categoria">Categoría</SortableHeader>
                    <SortableHeader field="duracion_horas">Duración</SortableHeader>
                    <SortableHeader field="capacidad_maxima">Capacidad</SortableHeader>
                    <SortableHeader field="precio_base">Precio</SortableHeader>
                    <SortableHeader field="dificultad">Dificultad</SortableHeader>
                    <SortableHeader field="estado">Estado</SortableHeader>
                    <TableHead>Acciones</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {items.length === 0 ? (
                    <EmptyState message="No se encontraron tours" colSpan={9} />
                ) : (
                    items.map((tour, index) => {
                        const id = tour.id_tour ?? tour.id;
                        const nombre = tour.nombre ?? tour.name;
                        const id_categoria = tour.id_categoria;
                        const duracion = tour.duracion_horas ?? tour.duration;
                        const capacidad = tour.capacidad_maxima ?? tour.capacity;
                        const precio = tour.precio_base ?? tour.price;
                        const dificultad = tour.dificultad ?? "—";
                        const estado = tour.estado ?? tour.status;
                        const precioDisplay = Number(precio || 0);
                        return (
                            <TableRow key={id}>
                                <TableCell className="font-mono text-xs text-muted-foreground">#{startIndex + index + 1}</TableCell>
                                <TableCell className="max-w-[260px]">
                                    <div className="font-medium truncate" title={nombre}>
                                        {nombre}
                                    </div>
                                    <FloatingTruncatedText
                                        text={tour.destino}
                                        title={`Destino · ${nombre}`}
                                        maxChars={38}
                                        className="max-w-[240px]"
                                    />
                                </TableCell>
                                <TableCell>
                                    {(() => {
                                        const categoriaNombre = getCategoriaNombre(tour, categories);
                                        return categoriaNombre ? (
                                            <Badge variant="secondary" className="font-normal">
                                                {categoriaNombre}
                                            </Badge>
                                        ) : (
                                            <span className="text-xs text-muted-foreground">Sin categoría</span>
                                        );
                                    })()}
                                </TableCell>
                                <TableCell>
                                    {duracion ? `${duracion} h` : "—"}
                                </TableCell>
                                <TableCell>{capacidad} pers.</TableCell>
                                <TableCell>${precioDisplay.toLocaleString()}</TableCell>
                                <TableCell>{dificultad}</TableCell>
                                <TableCell>
                                    <StatusBadge
                                        status={estado}
                                        map={tourStatusMap}
                                    />
                                </TableCell>
                                <TableCell>
                                    <div className="flex gap-2">
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => onDetail(tour)}
                                            style={{ color: "#ff9500" }}
                                        >
                                            <Eye className="h-4 w-4" />
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => onEdit(tour)}
                                            style={{ color: "#0d47a1" }}
                                        >
                                            <Pencil className="h-4 w-4" />
                                        </Button>
                                        <Button variant="ghost" size="sm" onClick={() => onDuplicate(tour)} title="Duplicar como borrador" aria-label={`Duplicar ${nombre}`}>
                                            <Copy className="h-4 w-4" />
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => onToggleStatus(tour)}
                                            style={{ color: "#1b5e20" }}
                                        >
                                            <Power className="h-4 w-4" />
                                        </Button>
                                        {tour.puede_eliminar !== false && (
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => onDelete(tour)}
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
