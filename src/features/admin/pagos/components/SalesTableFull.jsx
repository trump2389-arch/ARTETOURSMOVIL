import { Eye, Pencil, Power, Printer } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { openPrintablePaymentReceipt } from "@/shared/lib/paymentReceiptPdf";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/shared/components/ui/table";

import { StatusBadge, paymentStatusMap } from "@/features/admin/components/StatusBadge";
import { EmptyState } from "@/features/admin/components/EmptyState";

export function SalesTableFull({
    items,
    onDetail,
    onEdit,
    onDelete,
    onMarkAsPaid,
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
                    <SortableHeader field="invoice">Factura</SortableHeader>
                    <TableHead>Cliente</TableHead>
                    <TableHead>Tour</TableHead>
                    <SortableHeader field="date">Fecha</SortableHeader>
                    <TableHead>Total Venta</TableHead>
                    <TableHead>Abonado</TableHead>
                    <TableHead>Saldo Pendiente</TableHead>
                    <SortableHeader field="status">Estado</SortableHeader>
                    <TableHead>Acciones</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {items.length === 0 ? (
                    <EmptyState message="No se encontraron ventas" colSpan={10} />
                ) : (
                    items.map((s, index) => (
                        <TableRow key={s.id}>
                            <TableCell className="font-mono text-xs text-muted-foreground">#{startIndex + index + 1}</TableCell>
                            <TableCell className="font-mono text-primary">{s.invoice}</TableCell>
                            <TableCell>{s.client}</TableCell>
                            <TableCell>{s.tour}</TableCell>
                            <TableCell>{s.date}</TableCell>
                            <TableCell className="font-semibold">${Number(s.total ?? 0).toLocaleString("es-CO")}</TableCell>
                            <TableCell className="text-emerald-700 font-medium">${Number(s.paidAmount ?? 0).toLocaleString("es-CO")}</TableCell>
                            <TableCell className={Number(s.pendingAmount ?? 0) > 0 ? "text-amber-700 font-semibold" : "text-muted-foreground"}>
                                ${Number(s.pendingAmount ?? 0).toLocaleString("es-CO")}
                            </TableCell>
                            <TableCell>
                                <StatusBadge status={s.status} map={paymentStatusMap} />
                            </TableCell>
                            <TableCell>
                                <div className="flex gap-1">
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => onDetail(s)}
                                        style={{ color: "#ff9500" }}
                                    >
                                        <Eye className="h-4 w-4" />
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => onEdit(s)}
                                        style={{ color: "#0d47a1" }}
                                    >
                                        <Pencil className="h-4 w-4" />
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => onMarkAsPaid(s)}
                                        style={{ color: "#1b5e20" }}
                                        disabled={s.status === "paid"}
                                        title={s.status === "paid" ? "Ya está pagada" : "Marcar como pagada"}
                                    >
                                        <Power className="h-4 w-4" />
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() =>
                                            openPrintablePaymentReceipt({
                                                receiptNumber: s.invoice || `VENTA-${s.id}`,
                                                bookingCode: s.codigo_reserva || s.invoice,
                                                clientName: s.client,
                                                tourName: s.tour,
                                                paymentDate: s.date,
                                                methodName: "Resumen de venta",
                                                statusLabel: s.status === "paid" ? "PAGADA" : s.status === "cancelled" ? "CANCELADA" : "PENDIENTE",
                                                amount: Number(s.paidAmount ?? s.total ?? 0),
                                                saleTotal: Number(s.total ?? 0),
                                                paidTotal: Number(s.paidAmount ?? 0),
                                                pendingBalance: Number(s.pendingAmount ?? 0),
                                                notes: s.observaciones || "",
                                            })
                                        }
                                        style={{ color: "#2e7d32" }}
                                        title="Imprimir / Descargar recibo PDF"
                                    >
                                        <Printer className="h-4 w-4" />
                                    </Button>
                                </div>
                            </TableCell>
                        </TableRow>
                    ))
                )}
            </TableBody>
        </Table>
    );
}
