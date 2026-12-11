import { StatsGrid } from "@/features/admin/components/StatCard";
import { Calendar, CalendarCheck, Clock, DollarSign, Eye, MoreHorizontal } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { Button } from "@/shared/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu";
import { StatusBadge, bookingStatusMap } from "@/features/admin/components/StatusBadge";
import { EmptyState } from "@/features/admin/components/EmptyState";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, } from "@/shared/components/ui/dialog";
import { Label } from "@/shared/components/ui/label";
import { Input } from "@/shared/components/ui/input";
export function BookingsStats({ total, confirmadas, pendientes, canceladas, completadas, revenue }) {
    return (<StatsGrid stats={[
            { title: "Total Reservas", value: total, icon: Calendar, color: "text-primary" },
            { title: "Confirmadas", value: confirmadas, icon: CalendarCheck, color: "text-success" },
            { title: "Pendientes", value: pendientes, icon: Clock, color: "text-warning" },
            { title: "Canceladas", value: canceladas, icon: Calendar, color: "text-destructive" },
            { title: "Completadas", value: completadas, icon: CalendarCheck, color: "text-info" },
            { title: "Ingresos", value: revenue, icon: DollarSign, color: "text-secondary" },
        ]} columns={6}/>);
}
export function BookingsTable({ bookings, onDetail, onEdit, onDelete }) {
    return (<Table>
      <TableHeader>
        <TableRow>
          <TableHead>ID</TableHead>
          <TableHead>Cliente</TableHead>
          <TableHead>Tour</TableHead>
          <TableHead>Fecha</TableHead>
          <TableHead>Personas</TableHead>
          <TableHead>Total</TableHead>
          <TableHead>Estado</TableHead>
          <TableHead>Acciones</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {bookings.length === 0 ? (<EmptyState colSpan={8}/>) : (bookings.map((b) => (<TableRow key={b.id}>
              <TableCell className="font-mono">#{b.id}</TableCell>
              <TableCell>
                <div className="font-medium">{b.customer}</div>
                <div className="text-xs text-muted-foreground">{b.phone}</div>
              </TableCell>
              <TableCell>{b.tour}</TableCell>
              <TableCell>
                <div>{b.date}</div>
                <div className="text-xs text-muted-foreground">{b.time}</div>
              </TableCell>
              <TableCell>{b.people}</TableCell>
              <TableCell className="font-semibold">${b.total.toLocaleString()}</TableCell>
              <TableCell><StatusBadge status={b.status} map={bookingStatusMap}/></TableCell>
              <TableCell>
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" onClick={() => onDetail(b)} style={{ color: "#ff9500" }}><Eye className="h-4 w-4"/></Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm"><MoreHorizontal className="h-4 w-4"/></Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => onEdit(b)}>Editar</DropdownMenuItem>
                      <DropdownMenuItem onClick={() => onDelete(b)} className="text-destructive">Anular</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </TableCell>
            </TableRow>)))}
      </TableBody>
    </Table>);
}
export function BookingDetailDialog({ open, onOpenChange, booking }) {
    if (!booking)
        return null;
    const participantes = Array.isArray(booking.participantes) ? booking.participantes : [];
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[540px] max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Detalle de Reserva #{booking.id ?? booking.id_reserva}</DialogTitle>
                    <DialogDescription>Información en texto de la reserva seleccionada</DialogDescription>
                </DialogHeader>
                <div className="space-y-2.5 py-3 text-sm leading-relaxed">
                    <p><span className="font-semibold">Código de reserva:</span> {booking.codigo_reserva || `#${booking.id ?? booking.id_reserva}`}</p>
                    <p><span className="font-semibold">Fecha de reserva:</span> {booking.fecha_reserva || booking.date || "N/A"}</p>
                    <p><span className="font-semibold">Cliente titular:</span> {booking.customer || booking.turista_nombre || "—"}</p>
                    {booking.email && <p><span className="font-semibold">Correo del cliente:</span> {booking.email}</p>}
                    {booking.phone && <p><span className="font-semibold">Teléfono del cliente:</span> {booking.phone}</p>}
                    <p><span className="font-semibold">Estado:</span> {booking.status || booking.estado || "—"}</p>
                    <p><span className="font-semibold">Tour / Salida:</span> {booking.salida_label || `${booking.tour || booking.salida_tour_nombre || "—"} · ${booking.date || booking.salida_fecha || ""} ${booking.time || booking.salida_hora || ""}`.trim()}</p>
                    <p><span className="font-semibold">Guía:</span> {booking.guia_nombre || booking.guide_nombre || booking.guide || "Asignación pendiente"}</p>
                    <p><span className="font-semibold">Personas (Cupos):</span> {booking.people ?? (Number(booking.cantidad_adultos ?? 0) + Number(booking.cantidad_ninos ?? 0))} personas ({booking.cantidad_adultos ?? 0} adultos, {booking.cantidad_ninos ?? 0} niños)</p>
                    <p><span className="font-semibold">Precio unitario:</span> ${Number(booking.precio_unitario ?? 0).toLocaleString("es-CO")} COP</p>
                    <p><span className="font-semibold">Subtotal:</span> ${Number(booking.subtotal ?? booking.total ?? 0).toLocaleString("es-CO")} COP</p>
                    <p><span className="font-semibold">Descuento:</span> ${Number(booking.descuento ?? 0).toLocaleString("es-CO")} COP</p>
                    <p><span className="font-semibold">Total:</span> ${Number(booking.total ?? 0).toLocaleString("es-CO")} COP</p>
                    {(booking.status === "CANCELADA" || booking.estado === "CANCELADA") && (
                        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 space-y-1">
                            <p className="font-semibold text-destructive">Registro de anulación</p>
                            {booking.fecha_cancelacion && (
                                <p><span className="font-semibold">Fecha de anulación:</span> {booking.fecha_cancelacion}</p>
                            )}
                            {booking.anulada_por_nombre && (
                                <p><span className="font-semibold">Anulada por:</span> {booking.anulada_por_nombre}</p>
                            )}
                            {booking.motivo_cancelacion && (
                                <p><span className="font-semibold">Motivo:</span> {booking.motivo_cancelacion}</p>
                            )}
                        </div>
                    )}
                    {booking.observaciones && (
                        <p><span className="font-semibold">Observaciones:</span> {booking.observaciones}</p>
                    )}
                    {participantes.length > 0 && (
                        <div className="border-t pt-2.5 space-y-1">
                            <p className="font-semibold">Participantes ({participantes.length}):</p>
                            {participantes.map((p, idx) => (
                                <p key={p.id_participante ?? idx}>
                                    {idx + 1}. {[p.nombres, p.apellidos].filter(Boolean).join(" ") || "Participante"} — {p.tipo_documento ? `${p.tipo_documento}: ${p.numero_documento || "—"}` : p.numero_documento || "Sin doc"}{p.es_titular ? " (Titular)" : ""}
                                </p>
                            ))}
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
