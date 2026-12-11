import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Calendar, Users, DollarSign, MapPin, Eye } from "lucide-react";
import { StatusBadge } from "@/features/admin/components/StatusBadge";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/shared/components/ui/dialog";
import { Label } from "@/shared/components/ui/label";
import { Input } from "@/shared/components/ui/input";
import { Textarea } from "@/shared/components/ui/textarea";
import { ImageWithFallback } from "@/shared/components/figma/ImageWithFallback";
import { getTourImageUrl, mockCategoriasTour } from "../tourServices";
import { ESTADO_TOUR_OPTIONS } from "@/shared/constants/dbEnums";

const tourStatusMap = ESTADO_TOUR_OPTIONS.reduce((acc, opt) => {
    acc[opt.value] = {
        label: opt.label,
        variant:
            opt.value === "ACTIVO"
                ? "success"
                : opt.value === "INACTIVO"
                ? "destructive"
                : "secondary",
    };
    return acc;
}, {});

function getCategoriaNombre(tourOrId, categories = mockCategoriasTour) {
    if (tourOrId && typeof tourOrId === "object") {
        if (tourOrId.categoria_nombre) return tourOrId.categoria_nombre;
        tourOrId = tourOrId.id_categoria;
    }
    if (!tourOrId) return "Sin categoría";
    const target = Number(tourOrId);
    const list = Array.isArray(categories) && categories.length > 0 ? categories : mockCategoriasTour;
    const cat = list.find((c) => Number(c.id_categoria ?? c.id) === target);
    return cat ? cat.nombre : "Sin categoría";
}

export function ToursGrid({ tours, onDetail }) {
    if (tours.length === 0) {
        return (
            <div className="text-center py-12 text-muted-foreground">
                No se encontraron tours
            </div>
        );
    }
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {tours.map((tour) => {
                const id = tour.id_tour ?? tour.id;
                const nombre = tour.nombre ?? tour.name;
                const id_categoria = tour.id_categoria;
                const duracion = tour.duracion_horas ?? tour.duration;
                const capacidad = tour.capacidad_maxima ?? tour.capacity;
                const precio = tour.precio_base ?? tour.price;
                const descripcion = tour.descripcion ?? tour.description;
                const estado = tour.estado ?? tour.status;
                const dificultad = tour.dificultad;
                return (
                    <Card key={id} className="overflow-hidden">
                        <div className="h-40 w-full overflow-hidden bg-muted">
                            <ImageWithFallback
                                src={getTourImageUrl(tour)}
                                alt={nombre}
                                loading="lazy"
                                className="h-full w-full object-cover"
                            />
                        </div>
                        <CardHeader>
                            <div className="flex items-center justify-between">
                                <Badge variant="secondary">
                                    {getCategoriaNombre(tour)}
                                </Badge>
                                <StatusBadge
                                    status={estado}
                                    map={tourStatusMap}
                                />
                            </div>
                            <CardTitle className="mt-2">{nombre}</CardTitle>
                            <CardDescription className="line-clamp-2">
                                {descripcion ?? "Tour sin descripción."}
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="grid grid-cols-2 gap-3 text-sm">
                                <div className="flex items-center gap-2">
                                    <Calendar className="h-4 w-4 text-muted-foreground" />
                                    <span>
                                        {duracion ? `${duracion} h` : "—"}
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Users className="h-4 w-4 text-muted-foreground" />
                                    <span>{capacidad} pers.</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <DollarSign className="h-4 w-4 text-muted-foreground" />
                                    <span>
                                        $
                                        {Number(precio || 0).toLocaleString()}
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <MapPin className="h-4 w-4 text-muted-foreground" />
                                    <span className="truncate">
                                        {dificultad ?? "—"}
                                    </span>
                                </div>
                            </div>
                        </CardContent>
                        <CardFooter className="border-t pt-4">
                            <Button
                                variant="outline"
                                className="w-full"
                                onClick={() => onDetail(tour)}
                                style={{ color: "#ff9500" }}
                            >
                                <Eye className="h-4 w-4 mr-2" />
                                Ver detalle
                            </Button>
                        </CardFooter>
                    </Card>
                );
            })}
        </div>
    );
}

export function TourDetailDialog({ open, onOpenChange, tour, categories = mockCategoriasTour }) {
    if (!tour) return null;
    const nombre = tour.nombre ?? tour.name;
    const duracion = tour.duracion_horas ?? tour.duration;
    const capacidad = tour.capacidad_maxima ?? tour.capacity;
    const precio = tour.precio_base ?? tour.price;
    const descripcion = tour.descripcion ?? tour.description;
    const estado = tour.estado ?? tour.status;
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[580px] max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Detalle del Tour</DialogTitle>
                    <DialogDescription>Información en texto del tour seleccionado</DialogDescription>
                </DialogHeader>
                <div className="space-y-2.5 py-3 text-sm leading-relaxed">
                    <p><span className="font-semibold">Nombre:</span> {nombre || "—"}</p>
                    <p><span className="font-semibold">Categoría:</span> {getCategoriaNombre(tour, categories)}</p>
                    <p><span className="font-semibold">Estado:</span> {estado || "—"}</p>
                    <p><span className="font-semibold">Duración:</span> {duracion ? `${duracion} horas` : "—"}</p>
                    <p><span className="font-semibold">Capacidad máxima:</span> {capacidad ? `${capacidad} personas` : "—"}</p>
                    <p><span className="font-semibold">Precio base:</span> ${Number(precio || 0).toLocaleString("es-CO")} COP</p>
                    <p><span className="font-semibold">Dificultad:</span> {tour.dificultad || "—"}</p>
                    <p><span className="font-semibold">Punto de encuentro:</span> {tour.punto_encuentro || "—"}</p>
                    <p><span className="font-semibold">Destino:</span> {tour.destino || "—"}</p>
                    <p><span className="font-semibold">Edad mínima / máxima:</span> {tour.edad_minima ?? "—"} / {tour.edad_maxima ?? "—"}</p>
                    <p><span className="font-semibold">Descripción:</span> {descripcion || "Sin descripción."}</p>
                    {tour.incluye && <p><span className="font-semibold">Incluye:</span> {tour.incluye}</p>}
                    {tour.no_incluye && <p><span className="font-semibold">No incluye:</span> {tour.no_incluye}</p>}
                    {tour.recomendaciones && <p><span className="font-semibold">Recomendaciones:</span> {tour.recomendaciones}</p>}
                    {tour.politica_cancelacion && <p><span className="font-semibold">Política de cancelación:</span> {tour.politica_cancelacion}</p>}
                    {Array.isArray(tour.paradas) && tour.paradas.length > 0 && (
                        <div className="border-t pt-2.5 space-y-1">
                            <p className="font-semibold">Recorrido del tour:</p>
                            {tour.paradas.map((stop, index) => (
                                <p key={stop.id_parada ?? index}>
                                    {index + 1}. {stop.nombre} ({stop.direccion} · {Number(stop.tiempo_permanencia_minutos ?? 0)} min)
                                </p>
                            ))}
                        </div>
                    )}
                    <div className="border-t pt-2.5 space-y-1">
                        <p><span className="font-semibold">Costo estimado por persona:</span> {tour.costo_estimado_por_persona != null ? `$${Number(tour.costo_estimado_por_persona).toLocaleString("es-CO")} COP` : "Sin calcular"}</p>
                        <p><span className="font-semibold">Precio recomendado:</span> {tour.precio_recomendado != null ? `$${Number(tour.precio_recomendado).toLocaleString("es-CO")} COP` : "No disponible"}</p>
                        <p><span className="font-semibold">Participantes previstos / mínimo:</span> {tour.participantes_previstos != null ? `${tour.participantes_previstos} / ${tour.minimo_participantes ?? 1}` : "No disponible"}</p>
                        <p><span className="font-semibold">Distancia / traslado:</span> {tour.distancia_total_metros != null ? `${(Number(tour.distancia_total_metros) / 1000).toFixed(1)} km · ${Math.round(Number(tour.tiempo_desplazamiento_minutos ?? 0))} min` : "Sin calcular"}</p>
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
