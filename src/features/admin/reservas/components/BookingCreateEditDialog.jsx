import { useEffect, useMemo, useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2, User, Crown, Info } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { NumericInput, CurrencyInput } from "@/shared/components/PhoneInput";
import { Textarea } from "@/shared/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import { Switch } from "@/shared/components/ui/switch";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Separator } from "@/shared/components/ui/separator";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/components/ui/collapsible";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/shared/components/ui/form";
import { TIPO_DOCUMENTO_OPTIONS, ESTADO_RESERVA_OPTIONS } from "@/shared/constants/dbEnums";
import { NATIONALITY_OPTIONS, TURISTA_OPTIONS, SALIDA_OPTIONS, emptyParticipanteForm } from "../bookingServices";
import { reservaSchema } from "../validations/bookingValidation";

function SectionTitle({ title, subtitle }) {
  return (
    <div className="space-y-1 pt-2">
      <div className="flex items-center gap-2">
        <h4 className="font-semibold text-base text-foreground">{title}</h4>
      </div>
      {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
    </div>
  );
}

function CalcBadge({ label, value, subtext, highlight = false }) {
  return (
    <div
      className={`rounded-xl border px-3 py-2 flex flex-col justify-center transition-colors ${
        highlight
          ? "border-primary/30 bg-primary/10 text-primary shadow-sm"
          : "border-border/70 bg-muted/20 text-foreground"
      }`}
    >
      <span className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground leading-tight">
        {label}
      </span>
      <span className={`text-sm font-bold mt-0.5 leading-tight ${highlight ? "text-primary" : "text-foreground"}`}>
        {value}
      </span>
      {subtext && (
        <span className="text-[10px] text-muted-foreground mt-0.5 leading-tight">
          {subtext}
        </span>
      )}
    </div>
  );
}

function calculateAge(birthDate) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(birthDate ?? ""))) return null;
  const [year, month, day] = birthDate.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  const today = new Date();
  if (date > new Date(today.getFullYear(), today.getMonth(), today.getDate())) return null;
  let age = today.getFullYear() - year;
  if (today.getMonth() + 1 < month || (today.getMonth() + 1 === month && today.getDate() < day)) age -= 1;
  return age;
}

function getAgeIssue(birthDate, minAge, maxAge) {
  if (!birthDate) return "Ingresa la fecha de nacimiento para validar la edad.";
  const age = calculateAge(birthDate);
  if (age === null) return "La fecha no es válida o está en el futuro.";
  if (minAge != null && age < Number(minAge)) return `Edad mínima: ${minAge} años. La edad calculada es ${age}.`;
  if (maxAge != null && age > Number(maxAge)) return `Edad máxima: ${maxAge} años. La edad calculada es ${age}.`;
  return "";
}

function getParticipantAge(participant) {
  if (participant.fecha_nacimiento) return calculateAge(participant.fecha_nacimiento);
  if (participant.edad !== "" && participant.edad != null) return Number(participant.edad);
  return null;
}

const INFANT_MIN_FEE_COP = 18000;

function getParticipantAgeIssue(participant, minAge, maxAge) {
  const age = getParticipantAge(participant);
  if (age === null) return "Ingresa la edad para validar la elegibilidad.";
  if (!Number.isInteger(age) || age < 0 || age > 130) return "Ingresa una edad válida entre 0 y 130 años.";
  if (minAge != null && age < Number(minAge)) return `Edad mínima: ${minAge} años. La edad ingresada es ${age}.`;
  if (maxAge != null && age > Number(maxAge)) return `Edad máxima: ${maxAge} años. La edad ingresada es ${age}.`;
  return "";
}

function getInfantFeeCop(adultUnitPrice) {
  const pu = Math.max(0, Number(adultUnitPrice ?? 0));
  if (pu <= 0) return 0;
  return Math.min(pu, INFANT_MIN_FEE_COP);
}

export function BookingCreateEditDialog({ open, onOpenChange, formData, setFormData, onSubmit, isEdit = false }) {
  const [participantes, setParticipantes] = useState([]);
  const [participantesOpen, setParticipantesOpen] = useState(false);
  const [discountPercentage, setDiscountPercentage] = useState(0);
  const [discountError, setDiscountError] = useState("");

  const form = useForm({
    defaultValues: formData,
    resolver: zodResolver(reservaSchema),
    context: { participantes },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "participantes_array",
  });

  useEffect(() => {
    if (open) {
      const puInit = Number(formData?.precio_unitario ?? 0);
      const tarifaMinInit = getInfantFeeCop(puInit);
      const base = (Number(formData?.cantidad_adultos ?? 1) * puInit) + (Number(formData?.cantidad_ninos ?? 0) * tarifaMinInit);
      const percentage = base > 0
        ? Math.min(100, Math.max(0, Number(((Number(formData?.descuento ?? 0) / base) * 100).toFixed(2))))
        : 0;
      form.reset({ ...formData, descuento: percentage });
      const initial = Array.isArray(formData?.participantes) && formData.participantes.length > 0
        ? formData.participantes.map((p) => ({
            ...emptyParticipanteForm,
            ...p,
            edad: p.edad ?? (p.fecha_nacimiento ? calculateAge(p.fecha_nacimiento) ?? "" : ""),
          }))
        : [];
      setParticipantes(initial);
      setDiscountPercentage(percentage);
      setDiscountError("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const idSalida = form.watch("id_salida");
  const cantidadAdultos = form.watch("cantidad_adultos") ?? 1;
  const cantidadNinos = form.watch("cantidad_ninos") ?? 0;
  const precioUnitario = form.watch("precio_unitario") ?? 0;
  const estado = form.watch("estado") ?? "PENDIENTE";
  const idTurista = form.watch("id_turista");

  useEffect(() => {
    const salida = SALIDA_OPTIONS.find((s) => String(s.value) === String(idSalida));
    if (salida && salida.precioUnitario != null) {
      form.setValue("precio_unitario", Number(salida.precioUnitario), { shouldValidate: true });
    }
  }, [idSalida, form]);

  const { subtotalCalc, discountAmount, totalCalc, tarifaMinimaMenor5, ninosMenores5Count, tarifaAdultoCount } = useMemo(() => {
    const pu = Math.max(0, Number(precioUnitario ?? 0));
    const tarifaInfante = getInfantFeeCop(pu);
    const totalPax = Math.max(0, Number(cantidadAdultos ?? 0) + Number(cantidadNinos ?? 0));

    // Si los participantes tienen edades registradas, clasificamos menores de 5 años vs >= 5 años
    const agesDefined = participantes
      .map((p) => getParticipantAge(p))
      .filter((age) => age !== null && Number.isFinite(age) && age >= 0);

    let menoresDe5 = Math.max(0, Number(cantidadNinos ?? 0));
    let mayoresOIgual5 = Math.max(0, Number(cantidadAdultos ?? 0));

    if (agesDefined.length > 0) {
      const under5FromParticipants = agesDefined.filter((a) => a < 5).length;
      const over5FromParticipants = agesDefined.filter((a) => a >= 5).length;
      if (agesDefined.length === totalPax) {
        menoresDe5 = under5FromParticipants;
        mayoresOIgual5 = over5FromParticipants;
      } else if (under5FromParticipants > 0 || over5FromParticipants > 0) {
        menoresDe5 = under5FromParticipants;
        mayoresOIgual5 = Math.max(0, totalPax - menoresDe5);
      }
    }

    const subtotal = Math.max(0, (mayoresOIgual5 * pu) + (menoresDe5 * tarifaInfante));
    const discount = Math.round(subtotal * Number(discountPercentage ?? 0)) / 100;
    return {
      subtotalCalc: subtotal,
      discountAmount: discount,
      totalCalc: Math.max(0, subtotal - discount),
      tarifaMinimaMenor5: tarifaInfante,
      ninosMenores5Count: menoresDe5,
      tarifaAdultoCount: mayoresOIgual5,
    };
  }, [cantidadAdultos, cantidadNinos, precioUnitario, discountPercentage, participantes]);

  const salidaActual = useMemo(
    () => SALIDA_OPTIONS.find((s) => String(s.value) === String(idSalida)),
    [idSalida]
  );

  const expectedPassengers = Number(cantidadAdultos ?? 0) + Number(cantidadNinos ?? 0);
  const hasAgeLimit = salidaActual?.edad_minima != null || salidaActual?.edad_maxima != null;

  useEffect(() => {
    if (!open || !hasAgeLimit) return;
    setParticipantes((current) => {
      if (current.length >= expectedPassengers) return current;
      const missingCount = expectedPassengers - current.length;
      const newParticipants = Array.from({ length: missingCount }, (_, index) => ({
        ...emptyParticipanteForm,
        __id: Date.now() + index,
      }));
      return [...current, ...newParticipants];
    });
    setParticipantesOpen(true);
  }, [open, hasAgeLimit, expectedPassengers]);

  const turistaActual = useMemo(
    () => TURISTA_OPTIONS.find((t) => String(t.value) === String(idTurista)),
    [idTurista]
  );

  const agregarParticipante = () => {
    setParticipantes((prev) => [...prev, { ...emptyParticipanteForm, __id: Date.now() }]);
  };

  const eliminarParticipante = (index) => {
    setParticipantes((prev) => {
      const next = prev.filter((_, i) => i !== index);
      const currentAdults = Number(form.getValues("cantidad_adultos") ?? 0);
      const currentChildren = Number(form.getValues("cantidad_ninos") ?? 0);
      const totalPax = currentAdults + currentChildren;
      if (totalPax > next.length && totalPax > 1) {
        if (currentChildren > 0) {
          form.setValue("cantidad_ninos", currentChildren - 1, { shouldDirty: true, shouldValidate: true });
        } else if (currentAdults > 1) {
          form.setValue("cantidad_adultos", currentAdults - 1, { shouldDirty: true, shouldValidate: true });
        }
      }
      return next;
    });
  };

  const actualizarParticipante = (index, field, value) => {
    setParticipantes((prev) => {
      const next = prev.map((p, i) => (i === index ? { ...p, [field]: value } : p));
      if (field === "edad" || field === "fecha_nacimiento") {
        const ages = next.map((p) => getParticipantAge(p)).filter((a) => a !== null && Number.isFinite(a) && a >= 0);
        if (ages.length > 0 && ages.length === next.length) {
          const under5 = ages.filter((a) => a < 5).length;
          const over5 = ages.filter((a) => a >= 5).length;
          if (under5 + over5 > 0) {
            form.setValue("cantidad_ninos", under5, { shouldDirty: true, shouldValidate: true });
            form.setValue("cantidad_adultos", over5, { shouldDirty: true, shouldValidate: true });
          }
        }
      }
      return next;
    });
  };

  const handleSubmit = (datosLimpios) => {
    if (!Number.isFinite(Number(discountPercentage)) || Number(discountPercentage) < 0 || Number(discountPercentage) > 100) {
      setDiscountError("El descuento debe estar entre 0 % y 100 %.");
      return;
    }
    setDiscountError("");
    const minAge = salidaActual?.edad_minima ?? null;
    const maxAge = salidaActual?.edad_maxima ?? null;
    const invalidBirthDateIndex = participantes.findIndex((participant) =>
      participant.fecha_nacimiento && calculateAge(participant.fecha_nacimiento) === null
    );
    if (invalidBirthDateIndex >= 0) {
      setParticipantesOpen(true);
      toast.error(`La fecha de nacimiento del participante ${invalidBirthDateIndex + 1} no es válida o está en el futuro.`);
      return;
    }
    if (hasAgeLimit) {
      const expectedPassengers = Number(datosLimpios.cantidad_adultos ?? 0) + Number(datosLimpios.cantidad_ninos ?? 0);
      if (participantes.length !== expectedPassengers) {
        setParticipantesOpen(true);
        if (participantes.length < expectedPassengers) {
          const missingCount = expectedPassengers - participantes.length;
          setParticipantes((current) => current.length >= expectedPassengers ? current : [
            ...current,
            ...Array.from({ length: expectedPassengers - current.length }, (_, index) => ({
              ...emptyParticipanteForm,
              __id: Date.now() + index,
            })),
          ]);
          toast.info(`Agregué ${missingCount} ficha(s) de participante. Completa nombre, apellido y fecha de nacimiento de cada pasajero.`);
        } else {
          toast.error(`Hay ${participantes.length} participantes, pero la reserva tiene ${expectedPassengers} pasajeros. Ajusta la cantidad o elimina las fichas sobrantes.`);
        }
        return;
      }
      const incompleteParticipantIndex = participantes.findIndex((participant) =>
        !participant.nombres?.trim() || !participant.apellidos?.trim()
      );
      if (incompleteParticipantIndex >= 0) {
        setParticipantesOpen(true);
        toast.error(`Completa nombres y apellidos del participante ${incompleteParticipantIndex + 1}.`);
        return;
      }
      const invalidPassengerIndex = participantes.findIndex((participant) => getParticipantAgeIssue(participant, minAge, maxAge));
      if (invalidPassengerIndex >= 0) {
        setParticipantesOpen(true);
        toast.error(`El participante ${invalidPassengerIndex + 1}: ${getParticipantAgeIssue(participantes[invalidPassengerIndex], minAge, maxAge)}`);
        return;
      }
    }
    if (!hasAgeLimit) {
      const incompleteParticipantIndex = participantes.findIndex((participant) =>
        !participant.nombres?.trim() || !participant.apellidos?.trim()
      );
      if (incompleteParticipantIndex >= 0) {
        setParticipantesOpen(true);
        toast.error(`Completa nombres y apellidos del participante ${incompleteParticipantIndex + 1}.`);
        return;
      }
    }
    const payload = {
      id_turista: Number(datosLimpios.id_turista),
      id_salida: Number(datosLimpios.id_salida),
      cantidad_adultos: Number(datosLimpios.cantidad_adultos),
      cantidad_ninos: Number(datosLimpios.cantidad_ninos),
      precio_unitario: Number(datosLimpios.precio_unitario),
      descuento: discountAmount,
      estado: datosLimpios.estado,
      motivo_cancelacion: datosLimpios.estado === "CANCELADA" ? datosLimpios.motivo_cancelacion : null,
      observaciones: datosLimpios.observaciones || null,
      subtotal: subtotalCalc,
      total: totalCalc,
    };
    const participantesLimpios = participantes
      .filter((p) => p.nombres?.trim() && p.apellidos?.trim())
      .map(({ __id, ...rest }) => ({
        nombres: rest.nombres?.trim(),
        apellidos: rest.apellidos?.trim(),
        tipo_documento: rest.tipo_documento,
        numero_documento: rest.numero_documento?.trim(),
        edad: rest.edad === "" || rest.edad == null ? null : Number(rest.edad),
        fecha_nacimiento: rest.fecha_nacimiento || null,
        nacionalidad: rest.nacionalidad || null,
        es_titular: Boolean(rest.es_titular),
      }));
    const combined = { reserva: payload, participantes: participantesLimpios };
    setFormData?.(combined);
    onSubmit(combined);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[900px] max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Editar Reserva" : "Crear Nueva Reserva"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Actualiza los datos de la reserva y sus participantes"
              : "Selecciona turista, salida y completa la información de la reserva"}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
            {isEdit && (
              <div className="grid grid-cols-2 gap-3">
                <CalcBadge
                  label="Código de reserva (auto)"
                  value={form.watch("codigo_reserva") || "—"}
                />
                <CalcBadge
                  label="Fecha de reserva (auto)"
                  value={form.watch("fecha_reserva") || new Date().toISOString().split("T")[0]}
                />
              </div>
            )}

            <SectionTitle title="1. Turista y Salida" subtitle="Selecciona el cliente titular y la salida programada" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pl-2">
              <FormField
                control={form.control}
                name="id_turista"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Turista titular</FormLabel>
                    <Select
                      onValueChange={(v) => field.onChange(Number(v))}
                      value={field.value != null && field.value !== "" ? String(field.value) : undefined}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Seleccione un turista" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {TURISTA_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={String(opt.value)}>
                            <div className="flex items-center gap-2">
                              <User className="h-3.5 w-3.5 text-muted-foreground" />
                              <span>{opt.label}</span>
                              {opt.email && (
                                <span className="text-xs text-muted-foreground">· {opt.email}</span>
                              )}
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {turistaActual && (
                      <div className="text-xs text-muted-foreground pt-1">
                        {turistaActual.phone || turistaActual.email ? (
                          <>📞 {turistaActual.phone || ""} ✉️ {turistaActual.email || ""}</>
                        ) : null}
                      </div>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="id_salida"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Salida de tour</FormLabel>
                    <Select
                      onValueChange={(v) => field.onChange(Number(v))}
                      value={field.value != null && field.value !== "" ? String(field.value) : undefined}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Seleccione una salida" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {SALIDA_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={String(opt.value)}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {salidaActual && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        <Badge variant="outline" className="text-xs">
                          💰 ${Number(salidaActual.precioUnitario ?? 0).toLocaleString("es-CO")}
                        </Badge>
                        <Badge
                          variant="outline"
                          className={
                            "text-xs " +
                            (salidaActual.cuposDisponibles === 0
                              ? "border-destructive text-destructive"
                              : salidaActual.cuposDisponibles <= 3
                              ? "border-warning text-warning"
                              : "")
                          }
                        >
                          🎟️ {salidaActual.cuposDisponibles} cupos
                        </Badge>
                        {salidaActual.guiaNombre && (
                          <Badge variant="outline" className="text-xs">🧑‍🏫 {salidaActual.guiaNombre}</Badge>
                        )}
                      </div>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <Separator />
            <SectionTitle title="2. Personas, precios y descuentos" />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pl-2">
              <FormField
                control={form.control}
                name="cantidad_adultos"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Adultos y Niños (≥ 5 años)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={0}
                        {...field}
                        onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                      />
                    </FormControl>
                    <FormDescription className="text-[11px]">
                      Tarifa plena: ${Number(precioUnitario ?? 0).toLocaleString("es-CO")} COP
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="cantidad_ninos"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Niños menores (&lt; 5 años)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={0}
                        {...field}
                        onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                      />
                    </FormControl>
                    <FormDescription className="text-[11px]">
                      Tarifa mínima: ${Number(tarifaMinimaMenor5).toLocaleString("es-CO")} COP (póliza/asistencia)
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="precio_unitario"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Precio Unitario ($ COP)</FormLabel>
                    <FormControl>
                      <CurrencyInput
                        value={field.value}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        name={field.name}
                        placeholder="$ 0"
                      />
                    </FormControl>
                    <FormDescription className="text-[11px]">Precargado del tour.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="descuento"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Descuento (%)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={0}
                        max={100}
                        step={0.01}
                        {...field}
                        value={discountPercentage === 0 ? "" : discountPercentage}
                        placeholder="0"
                        onChange={(e) => {
                          const percentage = e.target.value === "" ? 0 : Number(e.target.value);
                          setDiscountPercentage(percentage);
                          field.onChange(percentage);
                          setDiscountError(percentage > 100 ? "El descuento máximo es 100 %." : "");
                        }}
                      />
                    </FormControl>
                    <FormDescription>
                      Descuento calculado: ${discountAmount.toLocaleString("es-CO")} COP
                    </FormDescription>
                    {discountError && <p className="text-sm font-medium text-destructive">{discountError}</p>}
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 pl-2 pt-1">
              <CalcBadge
                label="Total Pasajeros"
                value={`${tarifaAdultoCount + ninosMenores5Count} personas`}
                subtext={`${tarifaAdultoCount} tarifa plena · ${ninosMenores5Count} < 5 años`}
              />
              <CalcBadge
                label="Subtotal"
                value={`$${Number(subtotalCalc).toLocaleString("es-CO")} COP`}
                subtext="Antes de descuento"
              />
              <CalcBadge
                label={`Descuento (${Number(discountPercentage || 0)} %)`}
                value={`-$${Number(discountAmount).toLocaleString("es-CO")} COP`}
                subtext={Number(discountPercentage) > 0 ? "Descuento aplicado" : "Sin descuento"}
              />
              <CalcBadge
                label="Total a Cobrar"
                value={`$${Number(totalCalc).toLocaleString("es-CO")} COP`}
                subtext="Valor final reserva"
                highlight
              />
            </div>

            <SectionTitle
              title={`3. Participantes de la reserva (${participantes.length})`}
              subtitle={hasAgeLimit ? "Registra los datos y la fecha de nacimiento de cada pasajero para validar el rango de edad." : "Detalle de personas que asistirán al tour (opcional)."}
            />
            {(salidaActual?.edad_minima != null || salidaActual?.edad_maxima != null) && (
              <p className="pl-2 text-sm text-muted-foreground">
                Este tour requiere edades entre {salidaActual.edad_minima ?? "sin mínimo"} y {salidaActual.edad_maxima ?? "sin máximo"} años. Las fichas de participantes se ajustan a la cantidad de pasajeros.
              </p>
            )}
            <div className="pl-2">
              <Collapsible
                open={participantesOpen}
                onOpenChange={setParticipantesOpen}
                className="border rounded-lg"
              >
                <div className="flex items-center justify-between px-4 py-3">
                  <div className="flex items-center gap-2 text-sm">
                    <User className="h-4 w-4 text-muted-foreground" />
                      <span className="font-medium">
                      {participantes.length} de {expectedPassengers} participante(s)
                    </span>
                    {participantes.length > 0 && (
                      <Badge variant="outline" className="text-xs">
                        Titular:{" "}
                        {participantes.find((p) => p.es_titular)?.nombres || "sin marcar"}
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={agregarParticipante}
                    >
                      <Plus className="h-3.5 w-3.5 mr-1" />
                      Agregar participante
                    </Button>
                    <CollapsibleTrigger asChild>
                      <Button variant="ghost" size="sm" type="button">
                        {participantesOpen ? "Ocultar" : "Ver"} participantes
                      </Button>
                    </CollapsibleTrigger>
                  </div>
                </div>
                <CollapsibleContent className="px-4 pb-4 space-y-3">
                  {participantes.length === 0 ? (
                    <div className="text-sm text-muted-foreground text-center py-6 border border-dashed rounded-md">
                      No hay participantes agregados. Click en "Agregar participante" para registrar al menos el titular.
                    </div>
                  ) : (
                    participantes.map((p, idx) => (
                      <div key={p.__id ?? idx} className="border rounded-md p-3 space-y-3 bg-muted/30">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Badge variant="secondary" className="text-xs">
                              #{idx + 1}
                            </Badge>
                            {getParticipantAge(p) !== null && Number.isFinite(getParticipantAge(p)) && (
                              <Badge
                                variant="outline"
                                className={
                                  getParticipantAge(p) < 5
                                    ? "text-xs border-emerald-500/40 bg-emerald-50 text-emerald-800"
                                    : "text-xs border-primary/40 bg-primary/10 text-primary"
                                }
                              >
                                {getParticipantAge(p) < 5
                                  ? `Menor de 5 años · Tarifa mínima ($${Number(tarifaMinimaMenor5).toLocaleString("es-CO")} COP)`
                                  : `≥ 5 años · Tarifa adulto ($${Number(precioUnitario ?? 0).toLocaleString("es-CO")} COP)`}
                              </Badge>
                            )}
                            <div className="flex items-center gap-2 pl-2">
                              <FormLabel className="text-xs !mb-0">
                                <Crown className="h-3 w-3 inline mr-1 text-warning" />
                                Es titular
                              </FormLabel>
                              <Switch
                                checked={Boolean(p.es_titular)}
                                onCheckedChange={(v) => {
                                  setParticipantes((prev) =>
                                    prev.map((q, i) =>
                                      i === idx
                                        ? { ...q, es_titular: v }
                                        : v
                                        ? { ...q, es_titular: false }
                                        : q
                                    )
                                  );
                                }}
                              />
                            </div>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => eliminarParticipante(idx)}
                            className="text-destructive hover:text-destructive hover:bg-destructive/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                          <div>
                            <FormLabel className="text-xs">Tipo Doc.</FormLabel>
                            <Select
                              onValueChange={(v) => actualizarParticipante(idx, "tipo_documento", v)}
                              value={p.tipo_documento || undefined}
                            >
                              <SelectTrigger>
                                <SelectValue placeholder="Tipo" />
                              </SelectTrigger>
                              <SelectContent>
                                {TIPO_DOCUMENTO_OPTIONS.map((opt) => (
                                  <SelectItem key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div>
                            <FormLabel className="text-xs">Número Doc.</FormLabel>
                            <NumericInput
                              value={p.numero_documento ?? ""}
                              alphanumeric={p.tipo_documento === "PASAPORTE"}
                              onChange={(val) =>
                                actualizarParticipante(idx, "numero_documento", typeof val === "string" ? val : (val?.target?.value ?? ""))
                              }
                              placeholder="1020304050"
                            />
                          </div>
                          <div>
                            <FormLabel className="text-xs">Nombres *</FormLabel>
                            <Input
                              value={p.nombres ?? ""}
                              onChange={(e) => actualizarParticipante(idx, "nombres", e.target.value)}
                              placeholder="Juan José"
                            />
                          </div>
                          <div>
                            <FormLabel className="text-xs">Apellidos *</FormLabel>
                            <Input
                              value={p.apellidos ?? ""}
                              onChange={(e) => actualizarParticipante(idx, "apellidos", e.target.value)}
                              placeholder="Pérez"
                            />
                          </div>
                          <div>
                            <FormLabel className="text-xs">Fecha Nac. (opc)</FormLabel>
                            <Input
                              type="date"
                              max={new Date().toISOString().slice(0, 10)}
                              value={p.fecha_nacimiento ?? ""}
                              onChange={(e) => {
                                const fechaNacimiento = e.target.value;
                                actualizarParticipante(idx, "fecha_nacimiento", fechaNacimiento);
                                actualizarParticipante(idx, "edad", fechaNacimiento ? calculateAge(fechaNacimiento) ?? "" : "");
                              }}
                            />
                          </div>
                          <div>
                            <FormLabel className="text-xs">Edad {hasAgeLimit ? "*" : "(opc)"}</FormLabel>
                            <Input
                              type="number"
                              min={0}
                              max={130}
                              step={1}
                              value={p.edad !== "" && p.edad != null ? p.edad : (getParticipantAge(p) ?? "")}
                              onChange={(e) => {
                                const edad = e.target.value === "" ? "" : Number(e.target.value);
                                actualizarParticipante(idx, "edad", edad);
                                actualizarParticipante(idx, "fecha_nacimiento", "");
                              }}
                              placeholder="Años"
                              aria-required={hasAgeLimit}
                            />
                            {p.fecha_nacimiento && calculateAge(p.fecha_nacimiento) === null && (
                              <p className="mt-1 text-xs text-destructive">Fecha inválida o futura.</p>
                            )}
                            {hasAgeLimit && getParticipantAge(p) != null && getParticipantAgeIssue(p, salidaActual?.edad_minima, salidaActual?.edad_maxima) && (
                              <p className="mt-1 text-xs text-destructive">{getParticipantAgeIssue(p, salidaActual?.edad_minima, salidaActual?.edad_maxima)}</p>
                            )}
                          </div>
                          <div className="md:col-span-2">
                            <FormLabel className="text-xs">Nacionalidad (opc)</FormLabel>
                            <Select
                              value={p.nacionalidad || "__empty__"}
                              onValueChange={(value) => actualizarParticipante(idx, "nacionalidad", value === "__empty__" ? "" : value)}
                            >
                              <SelectTrigger><SelectValue placeholder="Seleccionar nacionalidad" /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="__empty__">Sin seleccionar</SelectItem>
                                {p.nacionalidad && !NATIONALITY_OPTIONS.some((option) => option.value === p.nacionalidad) && (
                                  <SelectItem value={p.nacionalidad}>{p.nacionalidad}</SelectItem>
                                )}
                                {NATIONALITY_OPTIONS.map((option) => (
                                  <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </CollapsibleContent>
              </Collapsible>
            </div>

            <Separator />
            <SectionTitle title="4. Estado y notas" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pl-2">
              <div className="rounded-lg border p-3 flex items-center gap-3">
                <Info className="h-4 w-4 text-muted-foreground shrink-0" />
                <div className="text-xs text-muted-foreground space-y-0.5">
                  <div>📝 <strong>Regla de Tarifas por Edad (Colombia):</strong></div>
                  <div>• <strong>Desde 5 años en adelante:</strong> pagan tarifa plena de adulto (${Number(precioUnitario ?? 0).toLocaleString("es-CO")} COP).</div>
                  <div>• <strong>Menores de 5 años (0 a 4 años):</strong> pagan solo la tarifa mínima de asistencia médica y logística (${Number(tarifaMinimaMenor5).toLocaleString("es-CO")} COP).</div>
                  {estado === "CANCELADA" && (
                    <div className="text-destructive font-medium mt-1">
                      ⚠️ Al cancelar se devolverán los cupos a la salida.
                    </div>
                  )}
                </div>
              </div>
              {estado === "CANCELADA" && (
                <FormField
                  control={form.control}
                  name="motivo_cancelacion"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Motivo de cancelación (requerido)</FormLabel>
                      <FormControl>
                        <Textarea
                          {...field}
                          value={field.value ?? ""}
                          placeholder="Explique por qué se cancela la reserva (mín. 3 caracteres)"
                          rows={2}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
              <div className="md:col-span-2">
                <FormField
                  control={form.control}
                  name="observaciones"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Observaciones internas</FormLabel>
                      <FormControl>
                        <Textarea
                          {...field}
                          value={field.value ?? ""}
                          placeholder="Notas para el equipo: alergias, preferencias, logística, etc."
                          rows={3}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="estado"
                render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Estado de la reserva</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Seleccione estado" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {ESTADO_RESERVA_OPTIONS.map((opt) => (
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
            </div>

            <DialogFooter>
              <Button variant="outline" type="button" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button type="submit">{isEdit ? "Guardar Cambios" : "Crear Reserva"}</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
