import { useMemo, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/shared/components/ui/dialog";
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/shared/components/ui/form";
import { Input } from "@/shared/components/ui/input";
import { CurrencyInput } from "@/shared/components/PhoneInput";
import { Textarea } from "@/shared/components/ui/textarea";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/shared/components/ui/select";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { FormStepIndicator } from "@/shared/components/ui/form-step-indicator";
import { toast } from "sonner";
import { ESTADO_VENTA_OPTIONS } from "@/shared/constants/dbEnums.js";
import {
    mockReservasParaVentas,
    mockVentas,
    mockAbonos,
    metodosPagoCatalogo,
    reservaVentaOptions,
    ventaServices,
} from "../paymentServices";
import { ventaSchema } from "../validations/salesValidation";

const SALE_STEPS = ["Reserva y valores", "Abono, estado y notas"];

const ESTADO_VENTA_SIN_TODOS = ESTADO_VENTA_OPTIONS;
const getDiscountPercent = (subtotal, discountAmount) => {
    const base = Number(subtotal ?? 0);
    if (base <= 0) return 0;
    return Math.min(100, Math.max(0, Number(((Number(discountAmount ?? 0) / base) * 100).toFixed(2))));
};

export function SaleCreateEditDialog({
    open,
    onOpenChange,
    formData,
    setFormData,
    onSubmit,
    isEdit = false,
}) {
    const [currentStep, setCurrentStep] = useState(0);
    const [abonoPagoAhora, setAbonoPagoAhora] = useState(0);
    const [metodoPagoAbono, setMetodoPagoAbono] = useState("1");
    const [referenciaAbono, setReferenciaAbono] = useState("");
    const [isSaving, setIsSaving] = useState(false);
    const submittingRef = useRef(false);

    const form = useForm({
        resolver: zodResolver(ventaSchema),
        defaultValues: {
            id_reserva: formData.id_reserva ?? null,
            fecha_venta: formData.fecha_venta,
            subtotal: formData.subtotal,
            impuestos: formData.impuestos,
            descuento: getDiscountPercent(formData.subtotal, formData.descuento),
            total: formData.total,
            estado: formData.estado,
            observaciones: formData.observaciones,
        },
        mode: "onTouched",
    });

    useEffect(() => {
        if (open) {
            submittingRef.current = false;
            setIsSaving(false);
            setCurrentStep(0);
            setAbonoPagoAhora(0);
            setMetodoPagoAbono(String(metodosPagoCatalogo[0]?.id_metodo_pago ?? 1));
            setReferenciaAbono("");
            const matchingReserva = mockReservasParaVentas.find((r) => Number(r.id_reserva) === Number(formData.id_reserva));
            const baseTourPrice = Number(
                matchingReserva?.subtotal ??
                matchingReserva?.total ??
                formData.reserva_subtotal ??
                formData.subtotal ??
                0
            );
            form.reset({
                id_reserva: formData.id_reserva ?? null,
                fecha_venta: formData.fecha_venta ?? new Date().toISOString().split("T")[0],
                subtotal: baseTourPrice,
                impuestos: formData.impuestos ?? 0,
                descuento: getDiscountPercent(baseTourPrice, formData.descuento),
                total: formData.total || baseTourPrice,
                estado: formData.estado ?? "PENDIENTE",
                observaciones: formData.observaciones ?? "",
            });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    const idReservaSeleccionada = form.watch("id_reserva");
    const subtotalValor = form.watch("subtotal");
    const impuestosValor = form.watch("impuestos");
    const descuentoValor = form.watch("descuento");

    const reservaSeleccionada = useMemo(() => {
        if (!idReservaSeleccionada) return null;
        const idNum = Number(idReservaSeleccionada);
        return mockReservasParaVentas.find((r) => Number(r.id_reserva) === idNum) ?? null;
    }, [idReservaSeleccionada]);

    useEffect(() => {
        if (reservaSeleccionada) {
            const subtotalR = Number(reservaSeleccionada.subtotal ?? reservaSeleccionada.total ?? 0);
            if (!isEdit || Number(form.getValues("subtotal") ?? 0) === 0) {
                const descuentoR = getDiscountPercent(subtotalR, reservaSeleccionada.descuento);
                const impuestosR = Number(form.getValues("impuestos") ?? 0);
                const totalR = ventaServices.computeTotalFromDiscountPercent({
                    subtotal: subtotalR,
                    impuestos: impuestosR,
                    descuentoPorcentaje: descuentoR,
                });
                form.setValue("subtotal", subtotalR, { shouldDirty: true });
                form.setValue("descuento", descuentoR, { shouldDirty: true });
                form.setValue("total", totalR, { shouldDirty: true });
            }
            if (!form.getValues("fecha_venta")) {
                form.setValue("fecha_venta", new Date().toISOString().split("T")[0], { shouldDirty: true });
            }
        }
    }, [reservaSeleccionada, isEdit, form]);

    const computedTotal = useMemo(() => {
        return ventaServices.computeTotalFromDiscountPercent({
            subtotal: subtotalValor,
            impuestos: impuestosValor,
            descuentoPorcentaje: descuentoValor,
        });
    }, [subtotalValor, impuestosValor, descuentoValor]);
    const baseDespuesDescuento = Math.max(
        0,
        Number(subtotalValor ?? 0) - ventaServices.computeDescuento(subtotalValor, descuentoValor),
    );

    useEffect(() => {
        form.setValue("total", computedTotal, { shouldDirty: true });
    }, [computedTotal, form]);

    const abonosDeEstaVenta = useMemo(() => {
        if (!isEdit || !formData.id_venta) return [];
        const fromForm = Array.isArray(formData.abonos) && formData.abonos.length > 0 ? formData.abonos : null;
        const rawList = fromForm ?? mockAbonos.filter((a) => Number(a.id_venta) === Number(formData.id_venta));
        return rawList.map((a) => ({
            ...a,
            metodo_pago: a.metodo_pago || metodosPagoCatalogo.find((m) => Number(m.id_metodo_pago) === Number(a.id_metodo_pago))?.nombre || "",
        }));
    }, [isEdit, formData.id_venta, formData.abonos]);

    const sumaAbonosPrevios = useMemo(() => {
        return abonosDeEstaVenta.reduce((sum, a) => sum + Number(a.monto ?? 0), 0);
    }, [abonosDeEstaVenta]);

    const totalAbonadoConNuevo = sumaAbonosPrevios + Number(abonoPagoAhora ?? 0);
    const saldoPendiente = Math.max(0, computedTotal - totalAbonadoConNuevo);

    useEffect(() => {
        if (form.getValues("estado") === "CANCELADA") return;
        const nextStatus = totalAbonadoConNuevo >= computedTotal && computedTotal > 0
            ? "PAGADA"
            : totalAbonadoConNuevo > 0
                ? "PARCIAL"
                : "PENDIENTE";
        if (form.getValues("estado") !== nextStatus) {
            form.setValue("estado", nextStatus, { shouldDirty: true });
        }
    }, [totalAbonadoConNuevo, computedTotal, form]);

    const handleInternalSubmit = async (validatedData) => {
        if (submittingRef.current || isSaving) return;
        const abonoNuevo = Number(abonoPagoAhora ?? 0);
        const maxAbonoPermitido = Math.max(0, computedTotal - sumaAbonosPrevios);
        if (abonoNuevo > maxAbonoPermitido && computedTotal > 0) {
            toast.error(`El abono de $${abonoNuevo.toLocaleString("es-CO")} supera el saldo pendiente de $${maxAbonoPermitido.toLocaleString("es-CO")}.`);
            return;
        }
        const payload = {
            ...validatedData,
            id_reserva: Number(validatedData.id_reserva),
            subtotal: Number(validatedData.subtotal ?? 0),
            impuestos: Number(validatedData.impuestos ?? 0),
            descuento: ventaServices.computeDescuento(validatedData.subtotal, validatedData.descuento),
            total: Number(validatedData.total ?? 0),
            ...(abonoNuevo > 0
                ? {
                    abono_inicial: abonoNuevo,
                    id_metodo_pago_inicial: Number(metodoPagoAbono || 1),
                    referencia_inicial: referenciaAbono || (isEdit ? "Abono registrado en edición de venta" : "Abono inicial en creación de venta"),
                }
                : {}),
        };
        if (isEdit && formData.numero_venta) {
            payload.numero_venta = formData.numero_venta;
            payload.id_venta = formData.id_venta;
        }
        submittingRef.current = true;
        setIsSaving(true);
        try {
            await onSubmit(payload);
        } catch (err) {
            toast.error(err?.message ?? "Error al guardar la venta.");
        } finally {
            submittingRef.current = false;
            setIsSaving(false);
        }
    };

    const nextStep = async (e) => {
        e?.preventDefault?.();
        e?.stopPropagation?.();
        const valid = await form.trigger(["id_reserva", "fecha_venta", "subtotal", "descuento", "impuestos"]);
        if (valid) setCurrentStep((s) => Math.min(s + 1, SALE_STEPS.length - 1));
    };
    const prevStep = () => setCurrentStep((s) => Math.max(s - 1, 0));
    const isFirstStep = currentStep === 0;
    const isLastStep = currentStep === SALE_STEPS.length - 1;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[700px] max-h-[90vh] flex flex-col p-0 gap-0">
                <div className="px-6 py-4 border-b">
                    <DialogHeader className="text-left mb-4">
                        <DialogTitle>
                            {isEdit ? "Editar Venta" : "Crear Nueva Venta"}
                        </DialogTitle>
                        <DialogDescription>
                            {isEdit
                                ? "Actualiza la información de la venta paso a paso"
                                : "Ingresa los datos de la nueva venta en 2 pasos"}
                        </DialogDescription>
                    </DialogHeader>
                    <FormStepIndicator steps={SALE_STEPS} currentStep={currentStep} onStepClick={setCurrentStep} />
                </div>

                <Form {...form}>
                    <form onSubmit={(e) => e.preventDefault()} className="flex flex-col flex-1 min-h-0">
                        <div key={currentStep} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
                            {currentStep === 0 && (
                                <>
                                    <h3 className="font-semibold text-base mb-1">
                                        Paso 1 · {SALE_STEPS[0]}
                                    </h3>
                                    {(isEdit && (formData.numero_venta || formData.codigo_reserva)) && (
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="space-y-2">
                                                <FormLabel>Número de Venta</FormLabel>
                                                <Badge variant="outline" className="text-sm py-2 px-3 font-mono w-full justify-start">
                                                    {formData.numero_venta ?? "Se asigna al guardar"}
                                                </Badge>
                                            </div>
                                            {formData.codigo_reserva && (
                                                <div className="space-y-2">
                                                    <FormLabel>Reserva</FormLabel>
                                                    <Badge variant="secondary" className="text-sm py-2 px-3 font-mono w-full justify-start">
                                                        #{formData.codigo_reserva}
                                                    </Badge>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    <FormField
                                        control={form.control}
                                        name="id_reserva"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Reserva Asociada *</FormLabel>
                                                <Select
                                                    onValueChange={(v) => field.onChange(Number(v))}
                                                    defaultValue={field.value ? String(field.value) : undefined}
                                                    value={field.value ? String(field.value) : undefined}
                                                    disabled={isEdit}
                                                >
                                                    <FormControl>
                                                        <SelectTrigger>
                                                            <SelectValue placeholder="#codigo_reserva · Cliente · Tour · Fecha" />
                                                        </SelectTrigger>
                                                    </FormControl>
                                                    <SelectContent>
                                                        {reservaVentaOptions.map((opt) => {
                                                            const reservadaYa = mockVentas.some(
                                                                (v) => v.id_reserva === Number(opt.value) &&
                                                                    (!isEdit || v.id_venta !== formData.id_venta)
                                                            );
                                                            return (
                                                                <SelectItem
                                                                    key={opt.value}
                                                                    value={opt.value}
                                                                    disabled={reservadaYa}
                                                                >
                                                                    {opt.label}
                                                                    {reservadaYa && " (ya tiene venta)"}
                                                                </SelectItem>
                                                            );
                                                        })}
                                                    </SelectContent>
                                                </Select>
                                                {isEdit && reservaSeleccionada && (
                                                    <p className="text-xs text-muted-foreground">
                                                        {reservaSeleccionada.cliente_nombre} · {reservaSeleccionada.tour_nombre}
                                                    </p>
                                                )}
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <FormField
                                            control={form.control}
                                            name="fecha_venta"
                                            render={({ field }) => (
                                                <FormItem>
                                                    <FormLabel>Fecha de Venta *</FormLabel>
                                                    <FormControl>
                                                        <Input type="date" {...field} />
                                                    </FormControl>
                                                    <FormMessage />
                                                </FormItem>
                                            )}
                                        />
                                        <FormField
                                            control={form.control}
                                            name="subtotal"
                                            render={({ field }) => (
                                                <FormItem>
                                                    <FormLabel>Precio del Tour / Reserva ($ COP)</FormLabel>
                                                    <FormControl>
                                                        <CurrencyInput
                                                            value={field.value}
                                                            onChange={field.onChange}
                                                            onBlur={field.onBlur}
                                                            name={field.name}
                                                            placeholder="$ 0"
                                                        />
                                                    </FormControl>
                                                    <p className="text-[11px] text-muted-foreground">
                                                        Valor total de la reserva del tour.
                                                    </p>
                                                    <FormMessage />
                                                </FormItem>
                                            )}
                                        />
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                                        <FormField
                                            control={form.control}
                                            name="descuento"
                                            render={({ field }) => (
                                                <FormItem>
                                                    <FormLabel>Descuento (%)</FormLabel>
                                                    <FormControl>
                                                        <Input
                                                            type="number"
                                                            {...field}
                                                            value={field.value === 0 ? "" : field.value}
                                                            onChange={(e) => field.onChange(e.target.value === "" ? 0 : Number(e.target.value))}
                                                            placeholder="0"
                                                            min="0"
                                                            max="100"
                                                            step="0.01"
                                                        />
                                                    </FormControl>
                                                    <p className="text-[11px] text-muted-foreground">
                                                        Equivale a -${ventaServices.computeDescuento(subtotalValor, descuentoValor).toLocaleString("es-CO")} COP.
                                                    </p>
                                                    <FormMessage />
                                                </FormItem>
                                            )}
                                        />
                                        <FormField
                                            control={form.control}
                                            name="impuestos"
                                            render={({ field }) => (
                                                <FormItem>
                                                    <FormLabel>Impuestos adicionales ($ COP)</FormLabel>
                                                    <FormControl>
                                                        <CurrencyInput
                                                            value={field.value}
                                                            onChange={field.onChange}
                                                            onBlur={field.onBlur}
                                                            name={field.name}
                                                            placeholder="$ 0"
                                                        />
                                                    </FormControl>
                                                    <p className="text-[11px] text-muted-foreground">
                                                        Base gravable: ${baseDespuesDescuento.toLocaleString("es-CO")} COP.
                                                    </p>
                                                    <FormMessage />
                                                </FormItem>
                                            )}
                                        />
                                        <div className="rounded-xl border border-primary/25 bg-primary/5 p-3 space-y-1.5">
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="text-muted-foreground font-medium">Total Venta:</span>
                                                <span className="font-bold text-primary text-sm">${computedTotal.toLocaleString("es-CO")} COP</span>
                                            </div>
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="text-muted-foreground">Abonado previo:</span>
                                                <span className="font-semibold text-emerald-700">${sumaAbonosPrevios.toLocaleString("es-CO")} COP</span>
                                            </div>
                                        </div>
                                    </div>
                                </>
                            )}

                            {currentStep === 1 && (
                                <>
                                    <h3 className="font-semibold text-base mb-1">
                                        Paso 2 · {SALE_STEPS[1]}
                                    </h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                                        <div className="space-y-2">
                                            <FormLabel>Valor que paga en Abono ($ COP)</FormLabel>
                                            <CurrencyInput
                                                value={abonoPagoAhora}
                                                onChange={(val) => setAbonoPagoAhora(val)}
                                                placeholder="$ 0"
                                            />
                                            <p className="text-[11px] text-muted-foreground">
                                                {abonoPagoAhora > 0
                                                    ? `Se registrará un abono por $${Number(abonoPagoAhora).toLocaleString("es-CO")} COP.`
                                                    : "Ingresa aquí cuánto abona el cliente ahora."}
                                            </p>
                                        </div>
                                        <div className="rounded-xl border border-primary/25 bg-primary/5 p-3 space-y-1.5">
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="text-muted-foreground font-medium">Total Venta:</span>
                                                <span className="font-bold text-primary text-sm">${computedTotal.toLocaleString("es-CO")} COP</span>
                                            </div>
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="text-muted-foreground">Abonado total:</span>
                                                <span className="font-semibold text-emerald-700">${totalAbonadoConNuevo.toLocaleString("es-CO")} COP</span>
                                            </div>
                                            <div className="flex items-center justify-between text-xs border-t pt-1">
                                                <span className="font-medium text-muted-foreground">Saldo Pendiente:</span>
                                                <span className={`font-bold ${saldoPendiente > 0 ? "text-amber-700" : "text-emerald-700"}`}>
                                                    ${saldoPendiente.toLocaleString("es-CO")} COP
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    {abonoPagoAhora > 0 && (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-xl border border-primary/25 bg-primary/5 p-3.5">
                                            <div className="space-y-1.5">
                                                <FormLabel className="text-xs font-semibold">Método de Pago del Abono *</FormLabel>
                                                <Select value={metodoPagoAbono} onValueChange={setMetodoPagoAbono}>
                                                    <SelectTrigger className="bg-background">
                                                        <SelectValue placeholder="Seleccione método" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {metodosPagoCatalogo.map((m) => (
                                                            <SelectItem key={m.id_metodo_pago} value={String(m.id_metodo_pago)}>
                                                                {m.nombre}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                            <div className="space-y-1.5">
                                                <FormLabel className="text-xs font-semibold">Referencia / Comprobante (opcional)</FormLabel>
                                                <Input
                                                    className="bg-background"
                                                    value={referenciaAbono}
                                                    onChange={(e) => setReferenciaAbono(e.target.value)}
                                                    placeholder="Ej: Nequi, Transferencia, Pago en efectivo..."
                                                />
                                            </div>
                                        </div>
                                    )}

                                    {abonosDeEstaVenta.length > 0 && (
                                        <div className="border-t pt-3 space-y-2">
                                            <FormLabel>Abonos Asociados (solo lectura)</FormLabel>
                                            <div className="space-y-2 max-h-40 overflow-y-auto">
                                                {abonosDeEstaVenta.map((a) => (
                                                    <div
                                                        key={a.id_abono}
                                                        className="flex items-center justify-between p-2.5 rounded-lg bg-muted/40 text-sm"
                                                    >
                                                        <div>
                                                            <div className="font-medium">
                                                                {a.fecha_abono} · {a.metodo_pago}
                                                            </div>
                                                            <div className="text-xs text-muted-foreground">
                                                                {a.referencia || "Sin referencia"}
                                                            </div>
                                                        </div>
                                                        <div className="text-right font-semibold">
                                                            ${(a.monto ?? 0).toLocaleString()}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    <FormField
                                        control={form.control}
                                        name="estado"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Estado de Venta *</FormLabel>
                                                <Select
                                                    onValueChange={field.onChange}
                                                    defaultValue={field.value}
                                                    value={field.value}
                                                >
                                                    <FormControl>
                                                        <SelectTrigger><SelectValue /></SelectTrigger>
                                                    </FormControl>
                                                    <SelectContent>
                                                        {ESTADO_VENTA_SIN_TODOS.map((opt) => (
                                                            <SelectItem key={opt.value} value={opt.value}>
                                                                {opt.label}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                                <p className="text-xs text-muted-foreground">
                                                    PENDIENTE / PARCIAL / PAGADA se actualizan automáticamente según abonos.
                                                </p>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />

                                    <FormField
                                        control={form.control}
                                        name="observaciones"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Observaciones</FormLabel>
                                                <FormControl>
                                                    <Textarea
                                                        {...field}
                                                        value={field.value ?? ""}
                                                        placeholder="Notas internas sobre la venta..."
                                                        rows={3}
                                                    />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                </>
                            )}
                        </div>

                        <DialogFooter className="px-6 py-4 border-t bg-background justify-between">
                            <Button variant="outline" type="button" disabled={isSaving} onClick={() => onOpenChange(false)}>
                                Cancelar
                            </Button>
                            <div className="flex items-center gap-2">
                                {!isFirstStep && (
                                    <Button type="button" variant="outline" disabled={isSaving} onClick={prevStep}>
                                        Anterior
                                    </Button>
                                )}
                                {!isLastStep ? (
                                    <Button key="btn-next-sale" type="button" onClick={nextStep}>
                                        Siguiente
                                    </Button>
                                ) : (
                                    <Button
                                        key="btn-submit-sale"
                                        type="button"
                                        disabled={isSaving || form.formState.isSubmitting}
                                        onClick={() => form.handleSubmit(handleInternalSubmit)()}
                                    >
                                        {isSaving || form.formState.isSubmitting ? "Guardando..." : isEdit ? "Guardar Cambios" : "Crear Venta"}
                                    </Button>
                                )}
                            </div>
                        </DialogFooter>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
}
