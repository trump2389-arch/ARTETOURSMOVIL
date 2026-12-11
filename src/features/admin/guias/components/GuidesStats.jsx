import { StatsGrid } from "@/features/admin/components/StatCard";
import { Users, UserCheck, Clock, Star, Eye, Pencil, Phone, Mail, MoreHorizontal, Search, CheckCircle2, XCircle, Award, Languages } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { Button } from "@/shared/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu";
import { StatusBadge, estadoUsuarioMap } from "@/features/admin/components/StatusBadge";
import { EmptyState } from "@/features/admin/components/EmptyState";
import { guideServices, IDIOMA_OPTIONS, CERTIFICACION_OPTIONS } from "../guideServices";
import { NIVEL_IDIOMA_OPTIONS } from "@/shared/constants/dbEnums";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Label } from "@/shared/components/ui/label";
import { Input } from "@/shared/components/ui/input";
import { Badge } from "@/shared/components/ui/badge";
import { Separator } from "@/shared/components/ui/separator";

export function GuideStats({ total, disponibles, ocupados, inactivos, avgRating, filtered }) {
    return (<StatsGrid stats={[
            { title: "Total Guías", value: total, icon: Users, color: "text-primary" },
            { title: "Disponibles", value: disponibles, icon: UserCheck, color: "text-success" },
            { title: "Ocupados", value: ocupados, icon: Clock, color: "text-warning" },
            { title: "Inactivos", value: inactivos, icon: XCircle, color: "text-destructive" },
            { title: "Rating Promedio", value: avgRating, icon: Star, color: "text-secondary" },
            { title: "Resultados Filtrados", value: filtered, icon: Search, color: "text-info" },
        ]} columns={6}/>);
}

export function GuidesTable({ guides, onDetail, onEdit, onDelete }) {
    return (<Table>
      <TableHeader>
        <TableRow>
          <TableHead>Guía</TableHead>
          <TableHead>Contacto</TableHead>
          <TableHead>Especialidad</TableHead>
          <TableHead>Tours</TableHead>
          <TableHead>Rating</TableHead>
          <TableHead>Estado</TableHead>
          <TableHead>Acciones</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {guides.length === 0 ? (<EmptyState colSpan={7}/>) : (guides.map((g) => {
            const stars = guideServices.stars(g.rating);
            const id = g.id_guia ?? g.id_usuario;
            return (<TableRow key={id}>
                <TableCell>
                  <div className="font-medium">
                    {(g.firstName ?? "") + " " + (g.lastName ?? "")}
                  </div>
                  <div className="text-xs text-muted-foreground">Desde {g.joinedAt}</div>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-1 text-sm"><Mail className="h-3 w-3"/>{g.correo}</div>
                  <div className="flex items-center gap-1 text-sm text-muted-foreground"><Phone className="h-3 w-3"/>{g.telefono}</div>
                </TableCell>
                <TableCell className="max-w-[200px] truncate">
                    {g.especialidad || "—"}
                </TableCell>
                <TableCell>{g.toursCount}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-1">
                    <Star className="h-4 w-4 text-warning fill-warning"/>
                    <span className="font-semibold">{g.rating}</span>
                    <span className="text-xs text-muted-foreground">({stars.filled}/5)</span>
                  </div>
                </TableCell>
                <TableCell>
                    <StatusBadge status={g.estado} map={estadoUsuarioMap}/>
                </TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="sm" onClick={() => onDetail(g)} style={{ color: "#ff9500" }}><Eye className="h-4 w-4"/></Button>
                    <Button variant="ghost" size="sm" onClick={() => onEdit(g)} style={{ color: "#0d47a1" }}><Pencil className="h-4 w-4"/></Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm"><MoreHorizontal className="h-4 w-4"/></Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => onDelete(g)} className="text-destructive">Eliminar</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </TableCell>
              </TableRow>);
        }))}
      </TableBody>
    </Table>);
}

export function GuideDetailDialog({ open, onOpenChange, guide }) {
    if (!guide)
        return null;
    const id = guide.id_guia ?? guide.id_usuario;
    const nombreCompleto = `${guide.firstName ?? ""} ${guide.lastName ?? ""}`.trim();
    const idiomasTexto =
        (guide.idiomas ?? []).length === 0
            ? "Sin idiomas registrados"
            : (guide.idiomas ?? [])
                  .map((i) => {
                      const nombre = IDIOMA_OPTIONS.find((o) => o.value === i.id_idioma)?.label ?? `Idioma #${i.id_idioma}`;
                      const nivel = NIVEL_IDIOMA_OPTIONS.find((n) => n.value === i.nivel)?.label ?? i.nivel;
                      return `${nombre} (${nivel})`;
                  })
                  .join(", ");

    const certificacionesPuente = guide.certificaciones_puente ?? [];

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[560px] max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Detalle del Guía</DialogTitle>
                    <DialogDescription>Información en texto de {nombreCompleto || "este guía"}</DialogDescription>
                </DialogHeader>

                <div className="space-y-2.5 py-3 text-sm leading-relaxed">
                    <p><span className="font-semibold">ID Guía:</span> {id}</p>
                    <p><span className="font-semibold">ID Usuario:</span> {guide.id_usuario ?? id}</p>
                    <p><span className="font-semibold">Nombre completo:</span> {nombreCompleto || "—"}</p>
                    <p><span className="font-semibold">Correo electrónico:</span> {guide.correo || "—"}</p>
                    <p><span className="font-semibold">Teléfono:</span> {guide.telefono || "—"}</p>
                    <p><span className="font-semibold">Documento:</span> {guide.tipo_documento ? `${guide.tipo_documento} - ${guide.numero_documento || ""}` : guide.numero_documento || "—"}</p>
                    <p><span className="font-semibold">Fecha de nacimiento:</span> {guide.fecha_nacimiento || "N/A"}</p>
                    <p><span className="font-semibold">Género:</span> {guide.genero || "N/A"}</p>
                    <p><span className="font-semibold">Nacionalidad:</span> {guide.nacionalidad || "N/A"}</p>
                    <p><span className="font-semibold">País y ciudad de residencia:</span> {[guide.ciudad_residencia, guide.pais_residencia].filter(Boolean).join(", ") || "N/A"}</p>
                    <p><span className="font-semibold">Dirección:</span> {guide.direccion || "N/A"}</p>
                    <p><span className="font-semibold">Años de experiencia:</span> {guide.experiencia_anios ?? (guide.experiencia_anios === 0 ? "0" : "N/A")}</p>
                    <p><span className="font-semibold">Especialidad principal:</span> {guide.especialidad || "N/A"}</p>
                    <p><span className="font-semibold">Estado:</span> {guide.estado || "—"}</p>
                    <p><span className="font-semibold">Fecha de ingreso:</span> {guide.joinedAt || "—"}</p>
                    <p><span className="font-semibold">Tours realizados:</span> {guide.toursCount ?? 0}</p>
                    <p><span className="font-semibold">Calificación (Rating):</span> {guide.rating ?? 0} / 5</p>
                    <p><span className="font-semibold">Biografía:</span> {guide.biografia || "Sin biografía registrada."}</p>
                    <p><span className="font-semibold">Idiomas:</span> {idiomasTexto}</p>
                    <p><span className="font-semibold">Certificaciones:</span> {guide.certificaciones || "N/A"}</p>

                    {certificacionesPuente.length > 0 && (
                        <div className="border-t pt-2.5 space-y-1">
                            <p className="font-semibold">Detalle de certificaciones:</p>
                            {certificacionesPuente.map((c, idx) => {
                                const cert = CERTIFICACION_OPTIONS.find((o) => o.value === c.id_certificacion);
                                return (
                                    <p key={idx}>
                                        • {cert?.label ?? `Certificación #${c.id_certificacion}`} — Obtención: {c.fecha_obtencion || "—"}, Vencimiento: {c.fecha_vencimiento || "—"}, N°: {c.numero_certificado || "—"}
                                    </p>
                                );
                            })}
                        </div>
                    )}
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
