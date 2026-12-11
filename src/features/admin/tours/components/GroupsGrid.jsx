import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Button } from "@/shared/components/ui/button";
import { Users, Calendar, MapPin, Clock, Eye } from "lucide-react";
import { StatusBadge } from "@/features/admin/components/StatusBadge";
import { mockTours, tourServices } from "../tourServices";
import { mockGuides } from "@/features/admin/guias/guideServices";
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

const salidaStatusMap = {
    PROGRAMADA: { label: "Programada", variant: "secondary" },
    DISPONIBLE: { label: "Disponible", variant: "default" },
    COMPLETA: { label: "Completa", variant: "outline" },
    CANCELADA: { label: "Cancelada", variant: "destructive" },
    FINALIZADA: { label: "Finalizada", variant: "outline" },
};

function tourName(id_tour) {
    const t = mockTours.find((x) => String(x.id_tour ?? x.id) === String(id_tour));
    return t?.nombre ?? t?.name ?? "—";
}
function tourMeetingPoint(id_tour) {
    const t = mockTours.find((x) => String(x.id_tour ?? x.id) === String(id_tour));
    return t?.punto_encuentro ?? t.meetingPoint ?? "N/A";
}
function guideName(id_guia) {
    if (!id_guia) return "Sin asignar";
    const g = mockGuides.find((x) => String(x.id_guia ?? x.id) === String(id_guia));
    return g ? [g.firstName ?? g.nombre, g.lastName ?? g.apellido].filter(Boolean).join(" ") || g.name || "—" : "—";
}

export function GroupsGrid({ groups, onDetail }) {
    const items = groups;
    if (items.length === 0)
        return (
            <div className="text-center py-12 text-muted-foreground">
                No se encontraron salidas
            </div>
        );
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {items.map((s) => {
                const disp = s.cupos_disponibles ?? s.cupo_maximo;
                const max = s.cupo_maximo ?? 0;
                const pct = max > 0 ? Math.round(((max - disp) / max) * 100) : 0;
                return (
                    <Card key={s.id_salida ?? s.id}>
                        <CardHeader>
                            <div className="flex items-start justify-between">
                                <div>
                                    <CardTitle className="text-lg">
                                        {tourName(s.id_tour ?? s.tourId ?? s.tour)}
                                    </CardTitle>
                                    <p className="text-sm text-muted-foreground">
                                        Salida #{s.id_salida ?? s.id} ·{" "}
                                        {guideName(s.id_guia ?? s.guideId ?? s.guide)}
                                    </p>
                                </div>
                                <StatusBadge
                                    status={s.estado ?? s.status}
                                    map={salidaStatusMap}
                                />
                            </div>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid grid-cols-2 gap-3 text-sm">
                                <div className="flex items-center gap-2">
                                    <Calendar className="h-4 w-4 text-muted-foreground" />
                                    {s.fecha_salida ?? s.date}
                                </div>
                                <div className="flex items-center gap-2">
                                    <Clock className="h-4 w-4 text-muted-foreground" />
                                    {s.hora_salida ?? s.startTime}
                                    {s.hora_finalizacion ? ` – ${s.hora_finalizacion}` : ""}
                                </div>
                                <div className="flex items-center gap-2 col-span-2">
                                    <MapPin className="h-4 w-4 text-muted-foreground" />
                                    <span className="truncate">
                                        {tourMeetingPoint(s.id_tour ?? s.tourId ?? s.tour)}
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Users className="h-4 w-4 text-muted-foreground" />
                                    {disp}/{max} cupos
                                </div>
                                <div className="text-sm text-muted-foreground text-right">
                                    Ocupación {pct}%
                                </div>
                            </div>
                            <div>
                                <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                                    <div
                                        className={`h-full ${tourServices.occupancyColor(pct)}`}
                                        style={{ width: `${Math.min(100, pct)}%` }}
                                    />
                                </div>
                            </div>
                            <div className="flex items-center justify-between border-t pt-3">
                                <div className="text-sm">
                                    <span className="text-muted-foreground">Guía: </span>
                                    <span className="font-medium">
                                        {guideName(s.id_guia ?? s.guideId ?? s.guide)}
                                    </span>
                                </div>
                                {onDetail && (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => onDetail(s)}
                                        style={{ color: "#ff9500" }}
                                    >
                                        <Eye className="h-4 w-4 mr-2" />
                                        Ver detalle
                                    </Button>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                );
            })}
        </div>
    );
}

export function GroupDetailDialog({ open, onOpenChange, group }) {
    const s = group;
    if (!s) return null;
    const disp = s.cupos_disponibles ?? s.cupo_maximo;
    const max = s.cupo_maximo ?? 0;
    const pct = max > 0 ? Math.round(((max - disp) / max) * 100) : 0;
    const id_tour = s.id_tour ?? s.tourId ?? s.tour;
    const id_guia = s.id_guia ?? s.guideId ?? s.guide;
    const nombreTour = s.tour_nombre || tourName(id_tour);
    const nombreGuia = s.guia_nombre || guideName(id_guia);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[520px] max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>
                        Detalle de Salida #{s.id_salida ?? s.id}
                    </DialogTitle>
                    <DialogDescription>Información en texto de la salida de tour</DialogDescription>
                </DialogHeader>

                <div className="space-y-2.5 py-3 text-sm leading-relaxed">
                    <p><span className="font-semibold">Tour:</span> {nombreTour}</p>
                    <p><span className="font-semibold">Estado:</span> {s.estado ?? s.status ?? "—"}</p>
                    <p><span className="font-semibold">Fecha de salida:</span> {String(s.fecha_salida ?? s.date ?? "—").slice(0, 10)}</p>
                    <p><span className="font-semibold">Hora de salida:</span> {s.hora_salida ?? s.startTime ?? "—"}</p>
                    <p><span className="font-semibold">Hora de finalización:</span> {s.hora_finalizacion || "—"}</p>
                    <p><span className="font-semibold">Guía asignado:</span> {nombreGuia}</p>
                    <p><span className="font-semibold">Cupos totales / disponibles:</span> {disp} disponibles de {max} ({pct}% ocupación)</p>
                    <p><span className="font-semibold">Punto de encuentro:</span> {tourMeetingPoint(id_tour)}</p>
                    <p><span className="font-semibold">Observaciones:</span> {s.observaciones ?? s.notes ?? "Sin observaciones."}</p>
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
