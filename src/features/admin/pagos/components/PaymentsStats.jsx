import { useEffect, useState } from "react";
import { StatsGrid } from "@/features/admin/components/StatCard";
import { Receipt, CheckCircle, DollarSign, Clock, Eye, MoreHorizontal, FileText, CheckCircle2, XCircle, ExternalLink } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { Button } from "@/shared/components/ui/button";
import { Textarea } from "@/shared/components/ui/textarea";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu";
import { StatusBadge, paymentStatusMap } from "@/features/admin/components/StatusBadge";
import { EmptyState } from "@/features/admin/components/EmptyState";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, } from "@/shared/components/ui/dialog";
import { Label } from "@/shared/components/ui/label";
import { Input } from "@/shared/components/ui/input";
import { paymentServices } from "../paymentServices";
import { toast } from "sonner";
export function PaymentsStats({ total, completed, collected, pending }) {
    return (<StatsGrid stats={[
            { title: "Total Abonos", value: total, icon: Receipt, color: "text-primary" },
            { title: "Completados", value: completed, icon: CheckCircle, color: "text-success" },
            { title: "Recaudado", value: collected, icon: DollarSign, color: "text-secondary" },
            { title: "Pendiente", value: pending, icon: Clock, color: "text-warning" },
        ]} columns={4}/>);
}
export function PaymentsTable({ payments, onDetail }) {
    return (<Table>
      <TableHeader>
        <TableRow>
          <TableHead>Factura</TableHead>
          <TableHead>Cliente</TableHead>
          <TableHead>Tour</TableHead>
          <TableHead>Fecha</TableHead>
          <TableHead>Método</TableHead>
          <TableHead>Monto</TableHead>
          <TableHead>Estado</TableHead>
          <TableHead>Acciones</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {payments.length === 0 ? (<EmptyState colSpan={8}/>) : (payments.map((p) => (<TableRow key={p.id}>
              <TableCell className="font-mono text-primary">{p.invoice}</TableCell>
              <TableCell>{p.client}</TableCell>
              <TableCell>{p.tour}</TableCell>
              <TableCell>{p.date}</TableCell>
              <TableCell>{p.method}</TableCell>
              <TableCell className="font-semibold">${p.amount.toLocaleString()}</TableCell>
              <TableCell><StatusBadge status={p.status} map={paymentStatusMap}/></TableCell>
              <TableCell>
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" onClick={() => onDetail(p)} style={{ color: "#ff9500" }}><Eye className="h-4 w-4"/></Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm"><MoreHorizontal className="h-4 w-4"/></Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem>Registrar nuevo abono</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </TableCell>
            </TableRow>)))}
      </TableBody>
    </Table>);
}
export function PaymentDetailDialog({ open, onOpenChange, payment, onApprove, onReject }) {
    const [receiptPreviewUrl, setReceiptPreviewUrl] = useState("");
    const [receiptMime, setReceiptMime] = useState("");
    const [loadingReceipt, setLoadingReceipt] = useState(false);
    const [rejectReason, setRejectReason] = useState("");
    const [showRejectBox, setShowRejectBox] = useState(false);
    const [submittingReview, setSubmittingReview] = useState(false);

    useEffect(() => {
        if (!open || !payment) {
            setReceiptPreviewUrl("");
            setReceiptMime("");
            setShowRejectBox(false);
            setRejectReason("");
            return;
        }
        const paymentId = payment.id_abono ?? payment.id;
        if (!payment.tiene_comprobante && !payment.comprobante_url) {
            setReceiptPreviewUrl("");
            setReceiptMime("");
            return;
        }
        let cancelled = false;
        let objectUrl = "";
        setLoadingReceipt(true);
        paymentServices.getComprobanteBlob(paymentId)
            .then((blob) => {
                if (cancelled || !blob) return;
                objectUrl = URL.createObjectURL(blob);
                setReceiptPreviewUrl(objectUrl);
                setReceiptMime(blob.type || payment.comprobante_mime || "");
            })
            .catch(() => {
                if (!cancelled) {
                    setReceiptPreviewUrl("");
                    setReceiptMime("");
                }
            })
            .finally(() => {
                if (!cancelled) setLoadingReceipt(false);
            });
        return () => {
            cancelled = true;
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [open, payment]);

    if (!payment)
        return null;
    const history = Array.isArray(payment.payments) ? payment.payments : [];
    const paid = history
        .filter((p) => p.status === "completed")
        .reduce((s, p) => s + Number(p.amount ?? 0), 0);
    const saleTotal = Number(payment.saleTotal ?? 0);
    const pending = Math.max(0, saleTotal - paid);
    const estadoTexto = paymentStatusMap[payment.status]?.label ?? payment.estado_aprobacion ?? payment.status ?? "—";
    const isPendingReview = payment.status === "pending" || payment.estado_aprobacion === "PENDIENTE";
    const isPdfReceipt = receiptMime.includes("pdf");

    const handleApproveClick = async () => {
        if (!onApprove) return;
        setSubmittingReview(true);
        try {
            await onApprove(payment);
        } finally {
            setSubmittingReview(false);
        }
    };

    const handleRejectClick = async () => {
        if (!onReject) return;
        if (rejectReason.trim().length < 3) {
            toast.error("Indica el motivo del rechazo (mínimo 3 caracteres).");
            return;
        }
        setSubmittingReview(true);
        try {
            await onReject(payment, rejectReason.trim());
            setShowRejectBox(false);
            setRejectReason("");
        } finally {
            setSubmittingReview(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[600px] max-h-[88vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Detalle de Abono — {payment.invoice}</DialogTitle>
                    <DialogDescription>Información, comprobante adjunto y revisión del pago</DialogDescription>
                </DialogHeader>
                <div className="space-y-2.5 py-3 text-sm leading-relaxed">
                    <p><span className="font-semibold">Factura asociada:</span> {payment.invoice || "—"}</p>
                    <p><span className="font-semibold">Cliente:</span> {payment.client || "—"}</p>
                    <p><span className="font-semibold">Tour:</span> {payment.tour || "—"}</p>
                    <p><span className="font-semibold">Fecha del pago:</span> {payment.date || "—"}</p>
                    <div className="flex items-center gap-2">
                        <span className="font-semibold">Estado del pago:</span>
                        <StatusBadge status={payment.status} map={paymentStatusMap} />
                    </div>
                    {payment.reserva_estado && (
                        <p><span className="font-semibold">Estado de la reserva:</span> {payment.reserva_estado}</p>
                    )}
                    <p><span className="font-semibold">Método de pago:</span> {payment.method || "—"}</p>
                    <p><span className="font-semibold">Referencia:</span> {payment.reference || "N/A"}</p>
                    <p><span className="font-semibold">Monto de este abono:</span> ${Number(payment.amount ?? 0).toLocaleString("es-CO")} COP</p>
                    <p><span className="font-semibold">Total de la factura:</span> ${saleTotal.toLocaleString("es-CO")} COP</p>
                    <p><span className="font-semibold">Total aprobado a la fecha:</span> ${paid.toLocaleString("es-CO")} COP</p>
                    <p><span className="font-semibold">Saldo pendiente:</span> ${pending.toLocaleString("es-CO")} COP</p>
                    {payment.revisado_por_nombre && (
                        <p><span className="font-semibold">Revisado por:</span> {payment.revisado_por_nombre}{payment.fecha_revision ? ` (${payment.fecha_revision})` : ""}</p>
                    )}
                    {payment.motivo_rechazo && (
                        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-destructive text-xs">
                            <strong>Motivo de rechazo:</strong> {payment.motivo_rechazo}
                        </div>
                    )}
                    {payment.observaciones && (
                        <p><span className="font-semibold">Observaciones:</span> {payment.observaciones}</p>
                    )}

                    <div className="border-t pt-3 space-y-2">
                        <p className="font-semibold">Comprobante de pago</p>
                        {loadingReceipt ? (
                            <p className="text-xs text-muted-foreground">Cargando comprobante...</p>
                        ) : receiptPreviewUrl ? (
                            isPdfReceipt ? (
                                <div className="flex items-center justify-between rounded-lg border bg-muted/20 p-3">
                                    <div className="flex items-center gap-2 text-xs font-medium">
                                        <FileText className="h-4 w-4 text-primary" />
                                        <span>Comprobante en formato PDF</span>
                                    </div>
                                    <Button size="sm" variant="outline" asChild>
                                        <a href={receiptPreviewUrl} target="_blank" rel="noopener noreferrer">
                                            <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
                                            Abrir PDF
                                        </a>
                                    </Button>
                                </div>
                            ) : (
                                <div className="space-y-2">
                                    <img
                                        src={receiptPreviewUrl}
                                        alt="Comprobante de pago"
                                        className="max-h-72 w-full rounded-lg border object-contain bg-muted/10"
                                    />
                                    <Button size="sm" variant="outline" asChild>
                                        <a href={receiptPreviewUrl} target="_blank" rel="noopener noreferrer">
                                            <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
                                            Abrir imagen en tamaño completo
                                        </a>
                                    </Button>
                                </div>
                            )
                        ) : (
                            <p className="text-xs text-muted-foreground">No hay comprobante adjunto para este abono.</p>
                        )}
                    </div>

                    {isPendingReview && (onApprove || onReject) && (
                        <div className="border-t pt-3 space-y-3">
                            <p className="font-semibold">Revisión administrativa</p>
                            <div className="flex flex-wrap gap-2">
                                {onApprove && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        disabled={submittingReview}
                                        className="bg-emerald-600 hover:bg-emerald-700 text-white"
                                        onClick={handleApproveClick}
                                    >
                                        <CheckCircle2 className="h-4 w-4 mr-1.5" />
                                        Aprobar Pago
                                    </Button>
                                )}
                                {onReject && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        disabled={submittingReview}
                                        className="border-destructive text-destructive hover:bg-destructive/10"
                                        onClick={() => setShowRejectBox((v) => !v)}
                                    >
                                        <XCircle className="h-4 w-4 mr-1.5" />
                                        Rechazar Pago
                                    </Button>
                                )}
                            </div>
                            {showRejectBox && (
                                <div className="space-y-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
                                    <Label htmlFor="motivo-rechazo-pago">Motivo del rechazo *</Label>
                                    <Textarea
                                        id="motivo-rechazo-pago"
                                        rows={2}
                                        value={rejectReason}
                                        onChange={(e) => setRejectReason(e.target.value)}
                                        placeholder="Ej: Comprobante ilegible, monto no coincide, referencia inválida..."
                                    />
                                    <div className="flex justify-end gap-2">
                                        <Button type="button" size="sm" variant="ghost" onClick={() => setShowRejectBox(false)}>
                                            Cancelar
                                        </Button>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="destructive"
                                            disabled={submittingReview}
                                            onClick={handleRejectClick}
                                        >
                                            Confirmar Rechazo
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {history.length > 0 && (
                        <div className="border-t pt-2.5 space-y-1">
                            <p className="font-semibold">Historial de abonos de esta venta ({history.length}):</p>
                            {history.map((p, idx) => (
                                <p key={p.id ?? idx}>
                                    • {p.date} · {p.method} · ${Number(p.amount ?? 0).toLocaleString("es-CO")} COP ({paymentStatusMap[p.status]?.label ?? p.status}) — Ref: {p.reference || "Sin referencia"}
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
