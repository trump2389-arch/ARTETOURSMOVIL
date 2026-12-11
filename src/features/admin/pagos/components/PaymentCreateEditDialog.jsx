import { useEffect, useMemo, useRef, useState } from "react";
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
import { api, isApiConfigured } from "@/shared/lib/api";
import {
    mockVentas,
    metodosPagoCatalogo,
    abonoServices,
    mockReservasParaVentas,
    ventaAbonoOptions,
} from "../paymentServices";
import { abonoSchema } from "../validations/salesValidation";

const PAYMENT_STEPS = ["Venta, método y monto", "Comprobante y observaciones"];

export function PaymentCreateEditDialog({
    open,
    onOpenChange,
    formData,
    setFormData,
    onSubmit,
    isEdit = false,
}) {
    const hasContextoSaleId = isEdit && !!formData.id_venta;
    const [currentStep, setCurrentStep] = useState(0);
    const [receiptFile, setReceiptFile] = useState(null);
    const [receiptPreview, setReceiptPreview] = useState("");
    const [savedReceiptPreview, setSavedReceiptPreview] = useState("");
    const [isSaving, setIsSaving] = useState(false);
    const submittingRef = useRef(false);

    const form = useForm({
        resolver: zodResolver(abonoSchema),
        defaultValues: {
            id_venta: formData.id_venta ?? null,
            fecha_abono: formData.fecha_abono,
            id_metodo_pago: formData.id_metodo_pago,
            monto: formData.monto,
            referencia: formData.referencia,
            comprobante_url: formData.comprobante_url,
            observaciones: formData.observaciones,
        },
        mode: "onTouched",
    });

    useEffect(() => {
        if (open) {
            submittingRef.current = false;
            setIsSaving(false);
            setCurrentStep(0);
            setReceiptFile(null);
            setSavedReceiptPreview("");
            form.reset({
                id_venta: formData.id_venta ?? null,
                fecha_abono: formData.fecha_abono ?? new Date().toISOString().split("T")[0],
                id_metodo_pago: formData.id_metodo_pago ?? null,
                monto: formData.monto ?? 0,
                referencia: formData.referencia ?? "",
                comprobante_url: formData.comprobante_url ?? "",
                observaciones: formData.observaciones ?? "",
            });
        }
        // Solo reiniciar al abrir el diálogo para evitar que setFormData reinicie isSubmitting a mitad del guardado
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    const idVentaSeleccionada = form.watch("id_venta");
    const montoIngresado = form.watch("monto");
    const comprobanteUrl = form.watch("comprobante_url");

    useEffect(() => {
        if (!receiptFile) {
            setReceiptPreview("");
            return undefined;
        }
        const previewUrl = URL.createObjectURL(receiptFile);
        setReceiptPreview(previewUrl);
        return () => URL.revokeObjectURL(previewUrl);
    }, [receiptFile]);

    useEffect(() => {
        if (!savedReceiptPreview.startsWith("blob:")) return undefined;
        return () => URL.revokeObjectURL(savedReceiptPreview);
    }, [savedReceiptPreview]);

    const { saldoPendiente, ventaSeleccionada, sumaAbonos } = useMemo(() => {
        if (!idVentaSeleccionada) return { saldoPendiente: null, ventaSeleccionada: null, sumaAbonos: 0 };
        const idNum = Number(idVentaSeleccionada);
        const venta = mockVentas.find((v) => Number(v.id_venta) === idNum) ?? null;
        if (!venta) return { saldoPendiente: null, ventaSeleccionada: null, sumaAbonos: 0 };
        const suma = abonoServices.getSumaAbonos(idNum);
        const montoActual = isEdit && formData.monto ? Number(formData.monto) : 0;
        const sumaSinActual = isEdit ? suma - montoActual : suma;
        const saldo = Math.max(0, Number(venta.total ?? 0) - sumaSinActual);
        return { saldoPendiente: saldo, ventaSeleccionada: venta, sumaAbonos: suma };
    }, [idVentaSeleccionada, isEdit, formData.monto]);

    const handleViewSavedReceipt = async () => {
        try {
            if (/^https?:\/\//i.test(comprobanteUrl)) {
                setSavedReceiptPreview(comprobanteUrl);
                return;
            }
            const image = await api.getBlob(comprobanteUrl);
            setSavedReceiptPreview(URL.createObjectURL(image));
        } catch (error) {
            toast.error(error.message || "No se pudo cargar el comprobante guardado.");
        }
    };

    const handleInternalSubmit = async (validatedData) => {
        if (submittingRef.current || isSaving) return;
        const monto = Number(validatedData.monto ?? 0);

        if (saldoPendiente !== null && monto > saldoPendiente) {
            toast.error(`El monto $${monto.toLocaleString("es-CO")} supera el saldo pendiente de $${saldoPendiente.toLocaleString("es-CO")}.`);
            form.setError("monto", {
                type: "manual",
                message: `Supera el saldo pendiente ($${saldoPendiente.toLocaleString("es-CO")})`,
            });
            return;
        }

        const payload = {
            ...validatedData,
            id_venta: Number(validatedData.id_venta),
            id_metodo_pago: Number(validatedData.id_metodo_pago),
            monto,
        };
        if (isEdit && formData.id_abono) {
            payload.id_abono = formData.id_abono;
        }
        submittingRef.current = true;
        setIsSaving(true);
        try {
            await onSubmit(payload, receiptFile);
        } finally {
            submittingRef.current = false;
            setIsSaving(false);
        }
    };

    const nextStep = async (e) => {
        e?.preventDefault?.();
        e?.stopPropagation?.();
        const valid = await form.trigger(["id_venta", "fecha_abono", "id_metodo_pago", "monto"]);
        if (!valid) return;
        const monto = Number(form.getValues("monto") ?? 0);
        if (saldoPendiente !== null && monto > saldoPendiente) {
            toast.error(`El monto $${monto.toLocaleString("es-CO")} supera el saldo pendiente de $${saldoPendiente.toLocaleString("es-CO")}.`);
            form.setError("monto", {
                type: "manual",
                message: `Supera el saldo pendiente ($${saldoPendiente.toLocaleString("es-CO")})`,
            });
            return;
        }
        setCurrentStep((s) => Math.min(s + 1, PAYMENT_STEPS.length - 1));
    };
    const prevStep = () => setCurrentStep((s) => Math.max(s - 1, 0));
    const isFirstStep = currentStep === 0;
    const isLastStep = currentStep === PAYMENT_STEPS.length - 1;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[600px] max-h-[90vh] flex flex-col p-0 gap-0">
                <div className="px-6 py-4 border-b">
                    <DialogHeader className="text-left mb-4">
                        <DialogTitle>
                            {isEdit ? "Editar Abono" : "Crear Nuevo Abono"}
                        </DialogTitle>
                        <DialogDescription>
                            {isEdit
                                ? "Actualiza la información del abono paso a paso"
                                : "Ingresa los datos del nuevo abono en 2 pasos"}
                        </DialogDescription>
                    </DialogHeader>
                    <FormStepIndicator steps={PAYMENT_STEPS} currentStep={currentStep} onStepClick={setCurrentStep} />
                </div>

                <Form {...form}>
                    <form onSubmit={(e) => e.preventDefault()} className="flex flex-col flex-1 min-h-0">
                        <div key={currentStep} className="flex-1 overflow-y-auto px-6 py-5">
                            {currentStep === 0 && (
                                <div className="space-y-4">
                                    <h3 className="font-semibold text-base mb-1">
                                        Paso 1 · {PAYMENT_STEPS[0]}
                                    </h3>
                                    <div className="grid grid-cols-2 gap-4">
                                        <FormField
                                            control={form.control}
                                            name="id_venta"
                                            render={({ field }) => (
                                                <FormItem className="col-span-2">
                                                    <FormLabel>Venta Asociada *</FormLabel>
                                                    <Select
                                                        onValueChange={(v) => field.onChange(Number(v))}
                                                        defaultValue={field.value ? String(field.value) : undefined}
                                                        value={field.value ? String(field.value) : undefined}
                                                        disabled={hasContextoSaleId}
                                                    >
                                                        <FormControl>
                                                            <SelectTrigger>
                                                                <SelectValue placeholder="Seleccione la venta" />
                                                            </SelectTrigger>
                                                        </FormControl>
                                                        <SelectContent>
                                                            {ventaAbonoOptions.map((opt) => (
                                                                <SelectItem key={opt.value} value={opt.value}>
                                                                    {opt.label}
                                                                </SelectItem>
                                                            ))}
                                                        </SelectContent>
                                                    </Select>
                                                    {hasContextoSaleId && ventaSeleccionada && (
                                                        <p className="text-xs text-muted-foreground">
                                                            Venta asociada desde la vista: {ventaSeleccionada.numero_venta}
                                                        </p>
                                                    )}
                                                    <FormMessage />
                                                </FormItem>
                                            )}
                                        />

                                        {saldoPendiente !== null && (
                                            <div className="col-span-2 space-y-2">
                                                <FormLabel>Saldo pendiente de la venta</FormLabel>
                                                <Badge
                                                    variant="outline"
                                                    className={`text-sm py-2 px-3 font-mono w-full justify-start ${saldoPendiente > 0
                                                        ? "bg-warning/10 text-warning font-semibold"
                                                        : "bg-success/10 text-success font-semibold"}`}
                                                >
                                                    ${saldoPendiente.toLocaleString()}
                                                </Badge>
                                                <p className="text-xs text-muted-foreground">
                                                    Total venta: ${(ventaSeleccionada?.total ?? 0).toLocaleString()}
                                                    {" · "}Abonado (otros): ${(sumaAbonos - (isEdit ? Number(formData.monto ?? 0) : 0)).toLocaleString()}
                                                </p>
                                                {saldoPendiente === 0 && (
                                                    <p className="text-xs text-success">
                                                        Venta se encuentra pagada en su totalidad.
                                                    </p>
                                                )}
                                            </div>
                                        )}

                                        <FormField
                                            control={form.control}
                                            name="fecha_abono"
                                            render={({ field }) => (
                                                <FormItem>
                                                    <FormLabel>Fecha de Abono *</FormLabel>
                                                    <FormControl>
                                                        <Input type="date" {...field} />
                                                    </FormControl>
                                                    <FormMessage />
                                                </FormItem>
                                            )}
                                        />

                                        <FormField
                                            control={form.control}
                                            name="id_metodo_pago"
                                            render={({ field }) => (
                                                <FormItem>
                                                    <FormLabel>Método de Pago *</FormLabel>
                                                    <Select
                                                        onValueChange={(v) => field.onChange(Number(v))}
                                                        defaultValue={field.value ? String(field.value) : undefined}
                                                        value={field.value ? String(field.value) : undefined}
                                                    >
                                                        <FormControl>
                                                            <SelectTrigger>
                                                                <SelectValue placeholder="Seleccione método" />
                                                            </SelectTrigger>
                                                        </FormControl>
                                                        <SelectContent>
                                                            {metodosPagoCatalogo.map((method) => ({ value: String(method.id_metodo_pago), label: method.nombre })).map((opt) => (
                                                                <SelectItem key={opt.value} value={opt.value}>
                                                                    {opt.label}
                                                                </SelectItem>
                                                            ))}
                                                        </SelectContent>
                                                    </Select>
                                                    <FormMessage />
                                                </FormItem>
                                            )}
                                        />

                                        <FormField
                                            control={form.control}
                                            name="monto"
                                            render={({ field }) => (
                                                <FormItem className="col-span-2">
                                                    <FormLabel>Monto ($ COP) *</FormLabel>
                                                    <FormControl>
                                                        <CurrencyInput
                                                            value={field.value}
                                                            onChange={field.onChange}
                                                            onBlur={field.onBlur}
                                                            name={field.name}
                                                            placeholder="$ 0"
                                                        />
                                                    </FormControl>
                                                    {saldoPendiente !== null && montoIngresado > saldoPendiente && (
                                                        <p className="text-xs text-destructive">
                                                            ⚠ Supera saldo pendiente (${saldoPendiente.toLocaleString("es-CO")})
                                                        </p>
                                                    )}
                                                    <FormMessage />
                                                </FormItem>
                                            )}
                                        />
                                    </div>
                                </div>
                            )}

                            {currentStep === 1 && (
                                <div className="space-y-4">
                                    <h3 className="font-semibold text-base mb-1">
                                        Paso 2 · {PAYMENT_STEPS[1]}
                                    </h3>
                                    <FormField
                                        control={form.control}
                                        name="referencia"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Referencia</FormLabel>
                                                <FormControl>
                                                    <Input
                                                        {...field}
                                                        value={field.value ?? ""}
                                                        placeholder="TXN-0001, NEQUI-001, Pago en hotel, etc."
                                                    />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />

                                    <FormField
                                        control={form.control}
                                        name="comprobante_url"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Foto del comprobante (opcional)</FormLabel>
                                                <FormControl>
                                                    <Input
                                                        type="file"
                                                        accept="image/jpeg,image/png,image/webp"
                                                        disabled={!isApiConfigured}
                                                        onChange={(event) => {
                                                            const file = event.target.files?.[0] ?? null;
                                                            if (!file) return;
                                                            if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
                                                                toast.error("Selecciona una imagen JPG, PNG o WEBP.");
                                                                event.target.value = "";
                                                                return;
                                                            }
                                                            if (file.size > 5 * 1024 * 1024) {
                                                                toast.error("La imagen no puede superar 5 MB.");
                                                                event.target.value = "";
                                                                return;
                                                            }
                                                            setReceiptFile(file);
                                                            setSavedReceiptPreview("");
                                                        }}
                                                    />
                                                </FormControl>
                                                <Input
                                                    type="url"
                                                    value={field.value ?? ""}
                                                    onChange={field.onChange}
                                                    placeholder="O pega un enlace al comprobante"
                                                />
                                                <p className="text-xs text-muted-foreground">
                                                    {isApiConfigured
                                                        ? "JPG, PNG o WEBP; máximo 5 MB."
                                                        : "Conecta la API para poder guardar fotos de comprobantes."}
                                                </p>
                                                {receiptPreview && (
                                                    <img
                                                        src={receiptPreview}
                                                        alt="Vista previa del nuevo comprobante"
                                                        className="mt-2 max-h-48 rounded-md border object-contain"
                                                    />
                                                )}
                                                {comprobanteUrl && /^https?:\/\//i.test(comprobanteUrl) && !receiptFile && (
                                                    <a
                                                        href={comprobanteUrl}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="text-sm text-primary underline"
                                                    >
                                                        Abrir comprobante actual
                                                    </a>
                                                )}
                                                {comprobanteUrl && !/^https?:\/\//i.test(comprobanteUrl) && !receiptFile && (
                                                    <Button type="button" variant="link" className="h-auto p-0" onClick={handleViewSavedReceipt}>
                                                        Ver comprobante guardado
                                                    </Button>
                                                )}
                                                {savedReceiptPreview && (
                                                    <img
                                                        src={savedReceiptPreview}
                                                        alt="Comprobante guardado"
                                                        className="mt-2 max-h-48 rounded-md border object-contain"
                                                    />
                                                )}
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
                                                        placeholder="Notas sobre el abono..."
                                                        rows={3}
                                                    />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                </div>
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
                                    <Button key="btn-next-payment" type="button" onClick={nextStep}>
                                        Siguiente
                                    </Button>
                                ) : (
                                    <Button
                                        key="btn-submit-payment"
                                        type="button"
                                        disabled={isSaving || form.formState.isSubmitting}
                                        onClick={() => form.handleSubmit(handleInternalSubmit)()}
                                    >
                                        {isSaving || form.formState.isSubmitting ? "Guardando..." : isEdit ? "Guardar Cambios" : "Crear Abono"}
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
