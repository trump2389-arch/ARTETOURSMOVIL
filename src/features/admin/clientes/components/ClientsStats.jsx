import { Users, UserCheck, UserX, DollarSign, Mail, Phone, Calendar, Eye, MapPin, ShieldAlert, FileText } from "lucide-react";
import { StatsGrid } from "@/features/admin/components/StatCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Button } from "@/shared/components/ui/button";
import { Avatar, AvatarFallback } from "@/shared/components/ui/avatar";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { StatusBadge, clientStatusMap } from "@/features/admin/components/StatusBadge";
import { clientServices } from "@/features/admin/clientes/clientServices";

export function ClientsStats({ total, activos, inactivos = 0, totalRevenue }) {
    return (
        <StatsGrid
            stats={[
                { title: "Total Clientes", value: total, icon: Users, color: "text-primary" },
                { title: "Clientes Activos", value: activos, icon: UserCheck, color: "text-success" },
                { title: "Clientes Inactivos", value: inactivos, icon: UserX, color: "text-muted-foreground" },
                { title: "Ingresos Totales", value: totalRevenue, icon: DollarSign, color: "text-secondary" },
            ]}
            columns={4}
        />
    );
}

export function ClientsGrid({ clients, onDetail }) {
    if (clients.length === 0) {
        return <div className="text-center py-12 text-muted-foreground">No se encontraron clientes</div>;
    }
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {clients.map((c) => (
                <Card key={c.id} className="hover:shadow-md transition">
                    <CardHeader>
                        <div className="flex items-center gap-3">
                            <Avatar className="h-12 w-12">
                                <AvatarFallback className="bg-primary text-primary-foreground">
                                    {clientServices.initials(c.name)}
                                </AvatarFallback>
                            </Avatar>
                            <div className="flex-1">
                                <CardTitle className="text-base">{c.name}</CardTitle>
                                <div className="text-xs text-muted-foreground">{c.nacionalidad || c.nationality || "—"}</div>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid grid-cols-2 gap-2 text-sm">
                            <div className="flex items-center gap-1">
                                <Mail className="h-3 w-3 text-muted-foreground" />
                                <span className="truncate">{c.email}</span>
                            </div>
                            <div className="flex items-center gap-1">
                                <Phone className="h-3 w-3 text-muted-foreground" />
                                <span>{c.phone}</span>
                            </div>
                            <div className="flex items-center gap-1">
                                <Calendar className="h-3 w-3 text-muted-foreground" />
                                <span>{c.bookings} reservas</span>
                            </div>
                            <div className="flex items-center gap-1">
                                <DollarSign className="h-3 w-3 text-muted-foreground" />
                                <span>${Number(c.totalSpent ?? 0).toLocaleString("es-CO")}</span>
                            </div>
                        </div>
                        <div className="flex items-center justify-between border-t pt-3">
                            <div className="text-xs text-muted-foreground">Última: {c.lastBooking || "—"}</div>
                            <Button variant="outline" size="sm" onClick={() => onDetail(c)} style={{ color: "#ff9500" }}>
                                <Eye className="h-4 w-4 mr-2" />
                                Ver
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            ))}
        </div>
    );
}

export function ClientDetailDialog({ open, onOpenChange, client }) {
    if (!client) return null;
    const fullName = client.name || client.nombre || "Cliente";
    const ubicacion = [client.ciudad_residencia, client.pais_residencia].filter(Boolean).join(", ");
    const documento = client.numero_documento
        ? `${client.tipo_documento || "DOC"} · ${client.numero_documento}`
        : "Sin documento";

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[540px] max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Detalle del Cliente</DialogTitle>
                    <DialogDescription>Información en texto de {fullName}</DialogDescription>
                </DialogHeader>

                <div className="space-y-2.5 py-3 text-sm leading-relaxed">
                    <p><span className="font-semibold">ID Cliente:</span> #{client.id_turista ?? client.id}</p>
                    <p><span className="font-semibold">Nombre completo:</span> {fullName}</p>
                    <p><span className="font-semibold">Estado:</span> {client.estado ?? client.status ?? "—"}</p>
                    <p><span className="font-semibold">Fecha de registro:</span> {client.registrationDate || client.fecha_registro || "—"}</p>
                    <p><span className="font-semibold">Documento:</span> {documento}</p>
                    <p><span className="font-semibold">Correo electrónico:</span> {client.email || client.correo || "—"}</p>
                    <p><span className="font-semibold">Teléfono:</span> {client.phone || client.telefono || "—"}</p>
                    <p><span className="font-semibold">Fecha de nacimiento:</span> {client.fecha_nacimiento || "—"}</p>
                    <p><span className="font-semibold">Género:</span> {client.genero || "—"}</p>
                    <p><span className="font-semibold">Nacionalidad:</span> {client.nacionalidad || client.nationality || "—"}</p>
                    <p><span className="font-semibold">Ciudad y país de residencia:</span> {ubicacion || "—"}</p>
                    <p><span className="font-semibold">Dirección:</span> {client.direccion || "—"}</p>
                    <p><span className="font-semibold">Contacto de emergencia:</span> {[client.contacto_emergencia_nombre, client.contacto_emergencia_parentesco && `(${client.contacto_emergencia_parentesco})`, client.contacto_emergencia_telefono].filter(Boolean).join(" ") || "—"}</p>
                    {client.preferencias && <p><span className="font-semibold">Preferencias:</span> {client.preferencias}</p>}
                    {client.observaciones && <p><span className="font-semibold">Observaciones:</span> {client.observaciones}</p>}
                    <p><span className="font-semibold">Reservas realizadas:</span> {Number(client.bookings ?? 0)} reservas</p>
                    <p><span className="font-semibold">Gasto total acumulado:</span> ${Number(client.totalSpent ?? 0).toLocaleString("es-CO")} COP</p>
                    <p><span className="font-semibold">Última reserva:</span> {client.lastBooking || client.ultima_reserva || "Sin reservas"}</p>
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
