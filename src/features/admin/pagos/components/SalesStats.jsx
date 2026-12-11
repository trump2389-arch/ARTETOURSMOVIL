import { StatsGrid } from "@/features/admin/components/StatCard";
import { FileText, CheckCircle, DollarSign, Percent, Eye, MoreHorizontal } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { Button } from "@/shared/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu";
import { StatusBadge, paymentStatusMap } from "@/features/admin/components/StatusBadge";
import { EmptyState } from "@/features/admin/components/EmptyState";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, } from "@/shared/components/ui/dialog";
import { Label } from "@/shared/components/ui/label";
import { Input } from "@/shared/components/ui/input";
export function SalesStats({ total, paid, revenue, commissions }) {
    return (<StatsGrid stats={[
            { title: "Total Ventas", value: total, icon: FileText, color: "text-primary" },
            { title: "Pagadas", value: paid, icon: CheckCircle, color: "text-success" },
            { title: "Ingresos", value: revenue, icon: DollarSign, color: "text-secondary" },
            { title: "Comisiones", value: commissions, icon: Percent, color: "text-warning" },
        ]} columns={4}/>);
}
export function SalesTable({ sales, onDetail }) {
    return (<Table>
      <TableHeader>
        <TableRow>
          <TableHead>Factura</TableHead>
          <TableHead>Cliente</TableHead>
          <TableHead>Tour</TableHead>
          <TableHead>Fecha</TableHead>
          <TableHead>Subtotal</TableHead>
          <TableHead>Descuento</TableHead>
          <TableHead>Total</TableHead>
          <TableHead>Estado</TableHead>
          <TableHead>Acciones</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {sales.length === 0 ? (<EmptyState colSpan={9}/>) : (sales.map((s) => (<TableRow key={s.id}>
              <TableCell className="font-mono text-primary">{s.invoice}</TableCell>
              <TableCell>{s.client}</TableCell>
              <TableCell>{s.tour}</TableCell>
              <TableCell>{s.date}</TableCell>
              <TableCell>${s.subtotal.toLocaleString()}</TableCell>
              <TableCell>${s.discount.toLocaleString()}</TableCell>
              <TableCell className="font-semibold">${s.total.toLocaleString()}</TableCell>
              <TableCell><StatusBadge status={s.status} map={paymentStatusMap}/></TableCell>
              <TableCell>
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" onClick={() => onDetail(s)} style={{ color: "#ff9500" }}><Eye className="h-4 w-4"/></Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm"><MoreHorizontal className="h-4 w-4"/></Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem>Editar</DropdownMenuItem>
                      <DropdownMenuItem className="text-destructive">Eliminar</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </TableCell>
            </TableRow>)))}
      </TableBody>
    </Table>);
}
export function SaleDetailDialog({ open, onOpenChange, sale }) {
    if (!sale)
        return null;
    const estadoTexto = paymentStatusMap[sale.status]?.label ?? sale.estado ?? sale.status ?? "—";
    const payments = Array.isArray(sale.payments) ? sale.payments : [];
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[540px] max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Detalle de Venta {sale.invoice}</DialogTitle>
                    <DialogDescription>Información en texto de la venta seleccionada</DialogDescription>
                </DialogHeader>
                <div className="space-y-2.5 py-3 text-sm leading-relaxed">
                    <p><span className="font-semibold">Factura / Número de venta:</span> {sale.invoice || "—"}</p>
                    <p><span className="font-semibold">Cliente:</span> {sale.client || "—"}</p>
                    <p><span className="font-semibold">Tour:</span> {sale.tour || "—"}</p>
                    <p><span className="font-semibold">Fecha de venta:</span> {sale.date || "—"}</p>
                    <p><span className="font-semibold">Estado:</span> {estadoTexto}</p>
                    <p><span className="font-semibold">Método de pago:</span> {sale.paymentMethod || "—"}</p>
                    <p><span className="font-semibold">Precio del Tour / Subtotal:</span> ${Number(sale.subtotal ?? 0).toLocaleString("es-CO")} COP</p>
                    <p><span className="font-semibold">Descuento:</span> -${Number(sale.discount ?? 0).toLocaleString("es-CO")} COP</p>
                    <p><span className="font-semibold">Impuestos aplicables:</span> ${Number(sale.impuestos ?? 0).toLocaleString("es-CO")} COP</p>
                    <p><span className="font-semibold">Total Venta:</span> ${Number(sale.total ?? 0).toLocaleString("es-CO")} COP</p>
                    <p><span className="font-semibold">Total Abonado:</span> ${Number(sale.paidAmount ?? 0).toLocaleString("es-CO")} COP</p>
                    <p><span className="font-semibold">Saldo Pendiente:</span> ${Number(sale.pendingAmount ?? 0).toLocaleString("es-CO")} COP</p>

                    <div className="border-t pt-2.5 space-y-1">
                        <p className="font-semibold">Historial de abonos ({payments.length}):</p>
                        {payments.length === 0 ? (
                            <p className="text-muted-foreground">Sin abonos registrados.</p>
                        ) : (
                            payments.map((p, idx) => (
                                <p key={p.id ?? idx}>
                                    • {p.date} · {p.method} · ${Number(p.amount ?? 0).toLocaleString("es-CO")} COP ({paymentStatusMap[p.status]?.label ?? p.status}) — Ref: {p.reference || "Sin referencia"}
                                </p>
                            ))
                        )}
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
