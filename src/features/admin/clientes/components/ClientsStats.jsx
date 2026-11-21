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

function DetailItem({ label, value }) {
    return (
        <div className="rounded-lg border bg-muted/20 p-3">
            <div className="text-xs text-muted-foreground">{label}</div>
            <div className="mt-0.5 text-sm font-medium break-words">{value || "—"}</div>
        </div>
    );
}

export function ClientDetailDialog({ open, onOpenChange, client }) {
    if (!client) return null;
    const fullName = client.name || client.nombre || "Cliente";
    const ubicacion = [client.ciudad_residencia, client.pais_residencia].filter(Boolean).join(", ");
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[680px] max-h-[88vh] overflow-y-auto">
                <DialogHeader>
                    <div className="flex items-center justify-between pr-4">
                        <div className="flex items-center gap-3">
                            <Avatar className="h-12 w-12">
                                <AvatarFallback className="bg-primary text-primary-foreground text-base font-semibold">
                                    {clientServices.initials(fullName)}
                                </AvatarFallback>
                            </Avatar>
                            <div>
                                <DialogTitle className="text-lg">{fullName}</DialogTitle>
                                <DialogDescription>
                                    Cliente #{client.id_turista ?? client.id} · Registrado el {client.registrationDate || client.fecha_registro || "—"}
                                </DialogDescription>
                            </div>
                        </div>
                        <StatusBadge status={client.estado ?? client.status} map={clientStatusMap} />
                    </div>
                </DialogHeader>

                <div className="space-y-4 py-2">
                    <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                            Identificación y Contacto
                        </h4>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                            <DetailItem
                                label="Documento"
                                value={
                                    client.numero_documento
                                        ? `${client.tipo_documento || "DOC"} · ${client.numero_documento}`
                                        : "Sin documento"
                                }
                            />
                            <DetailItem label="Correo electrónico" value={client.email || client.correo} />
                            <DetailItem label="Teléfono" value={client.phone || client.telefono} />
                            <DetailItem label="Fecha de nacimiento" value={client.fecha_nacimiento} />
                            <DetailItem label="Género" value={client.genero} />
                            <DetailItem label="Nacionalidad" value={client.nacionalidad || client.nationality} />
                        </div>
                    </div>

                    <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5" /> Ubicación y Residencia
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <DetailItem label="Ciudad y país de residencia" value={ubicacion} />
                            <DetailItem label="Dirección" value={client.direccion} />
                        </div>
                    </div>

                    <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-1.5">
                            <ShieldAlert className="h-3.5 w-3.5" /> Contacto de Emergencia
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <DetailItem label="Nombre" value={client.contacto_emergencia_nombre} />
                            <DetailItem label="Teléfono" value={client.contacto_emergencia_telefono} />
                            <DetailItem label="Parentesco" value={client.contacto_emergencia_parentesco} />
                        </div>
                    </div>

                    {(client.preferencias || client.observaciones) && (
                        <div>
                            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-1.5">
                                <FileText className="h-3.5 w-3.5" /> Preferencias y Observaciones
                            </h4>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <DetailItem label="Preferencias del cliente" value={client.preferencias} />
                                <DetailItem label="Observaciones internas" value={client.observaciones} />
                            </div>
                        </div>
                    )}

                    <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                            Resumen de Actividad
                        </h4>
                        <div className="grid grid-cols-3 gap-3">
                            <DetailItem label="Reservas realizadas" value={`${Number(client.bookings ?? 0)} reservas`} />
                            <DetailItem
                                label="Gasto total acumulado"
                                value={`$${Number(client.totalSpent ?? 0).toLocaleString("es-CO")} COP`}
                            />
                            <DetailItem label="Última reserva" value={client.lastBooking || client.ultima_reserva || "Sin reservas"} />
                        </div>
                    </div>
                </div>

                <DialogFooter>
                    <Button onClick={() => onOpenChange(false)}>Cerrar</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
