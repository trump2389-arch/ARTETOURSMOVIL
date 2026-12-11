import { Eye, Pencil, CheckCircle2, FileCheck2, Printer } from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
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

export function PaymentsTableFull({
    items,
    onDetail,
    onEdit,
    onDelete,
    onApprove,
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
                    <TableHead>Factura</TableHead>
                    <TableHead>Cliente</TableHead>
                    <TableHead>Tour</TableHead>
                    <SortableHeader field="date">Fecha Pago</SortableHeader>
                    <TableHead>Método</TableHead>
                    <TableHead>Monto</TableHead>
                    <SortableHeader field="status">Estado</SortableHeader>
                    <TableHead>Acciones</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {items.length === 0 ? (
                    <EmptyState message="No se encontraron abonos" colSpan={9} />
                ) : (
                    items.map((p, index) => (
                        <TableRow key={p.id}>
                            <TableCell className="font-mono text-xs text-muted-foreground">#{startIndex + index + 1}</TableCell>
                            <TableCell className="font-mono text-primary">{p.invoice}</TableCell>
                            <TableCell>{p.client}</TableCell>
                            <TableCell>{p.tour}</TableCell>
                            <TableCell>{p.date}</TableCell>
                            <TableCell>{p.method}</TableCell>
                            <TableCell className="font-semibold">
                                ${(p.amount ?? 0).toLocaleString()}
                            </TableCell>
                            <TableCell>
                                <div className="flex flex-col gap-1 items-start">
                                    <StatusBadge status={p.status} map={paymentStatusMap} />
                                    {p.tiene_comprobante && (
                                        <Badge variant="outline" className="text-[10px] gap-1 text-emerald-700 border-emerald-500/40">
                                            <FileCheck2 className="h-3 w-3" />
                                            Comprobante
                                        </Badge>
                                    )}
                                </div>
                            </TableCell>
                            <TableCell>
                                <div className="flex gap-1">
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => onDetail(p)}
                                        style={{ color: "#ff9500" }}
                                        title="Ver detalle y comprobante"
                                    >
                                        <Eye className="h-4 w-4" />
                                    </Button>
                                    {p.status === "pending" && typeof onApprove === "function" && (
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => onApprove(p)}
                                            style={{ color: "#15803d" }}
                                            title="Aprobar pago"
                                        >
                                            <CheckCircle2 className="h-4 w-4" />
                                        </Button>
                                    )}
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => onEdit(p)}
                                        style={{ color: "#0d47a1" }}
                                        title="Editar"
                                    >
                                        <Pencil className="h-4 w-4" />
                                    </Button>
                                    {p.status !== "rejected" && (
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() =>
                                                openPrintablePaymentReceipt({
                                                    receiptNumber: p.invoice || `ABONO-${p.id}`,
                                                    bookingCode: p.codigo_reserva || p.invoice,
                                                    clientName: p.client,
                                                    tourName: p.tour,
                                                    paymentDate: p.date,
                                                    methodName: p.method,
                                                    reference: p.referencia,
                                                    statusLabel: p.status === "pending" ? "EN REVISIÓN" : "APROBADO",
                                                    amount: Number(p.amount ?? 0),
                                                    saleTotal: p.venta_total != null ? Number(p.venta_total) : null,
                                                    notes: p.observaciones || "",
                                                })
                                            }
                                            style={{ color: "#2e7d32" }}
                                            title="Imprimir / Descargar recibo PDF"
                                        >
                                            <Printer className="h-4 w-4" />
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
