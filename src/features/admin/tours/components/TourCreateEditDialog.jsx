import { useEffect, useState } from "react";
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
import { Textarea } from "@/shared/components/ui/textarea";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/shared/components/ui/select";
import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Label } from "@/shared/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/components/ui/popover";
import { Check, ChevronsUpDown } from "lucide-react";
import { mockCategoriasTour, emptyTourForm } from "../tourServices";
import { TourRoutePricingSection, emptyTourRoutePricing, calculateColombianTourPricing } from "./TourRoutePricingSection";
import { tourSchema } from "../validations/tourValidation";
import { ESTADO_TOUR_OPTIONS, DIFICULTAD_OPTIONS } from "@/shared/constants/dbEnums";
import { toast } from "sonner";

function parseChecklist(value) {
    return String(value ?? "")
        .split(/[;,\n]/)
        .map((item) => item.trim())
        .filter(Boolean);
}

function buildChecklistOptions(tours, field) {
    return [...new Set(tours.flatMap((tour) => parseChecklist(tour[field])))].sort((a, b) => a.localeCompare(b, "es"));
}

function MultiSelectChecklist({ label, options, selected, onToggle }) {
    const [open, setOpen] = useState(false);

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button type="button" variant="outline" role="combobox" aria-expanded={open} className="w-full justify-between font-normal">
                    {selected.length ? `${selected.length} seleccionados` : `Seleccionar ${label.toLowerCase()}`}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-2" align="start">
                <div className="max-h-60 space-y-1 overflow-y-auto" role="group" aria-label={label}>
                    {options.length ? options.map((option) => {
                        const checked = selected.includes(option);
                        return (
                            <button
                                key={option}
                                type="button"
                                role="checkbox"
                                aria-checked={checked}
                                className="flex w-full items-start gap-2 rounded-sm px-2 py-2 text-left text-sm hover:bg-muted"
                                onClick={() => onToggle(option, !checked)}
                            >
                                <Checkbox checked={checked} aria-hidden="true" tabIndex={-1} />
                                <span className="flex-1">{option}</span>
                                {checked && <Check className="h-4 w-4 shrink-0 text-primary" />}
                            </button>
                        );
                    }) : <p className="px-2 py-3 text-sm text-muted-foreground">No hay opciones registradas en los tours existentes.</p>}
                </div>
            </PopoverContent>
        </Popover>
    );
}

export function TourCreateEditDialog({
    open,
    onOpenChange,
    formData,
    setFormData,
    tours = [],
    routeSchemaAvailable,
    tourId,
    onSubmit,
    isEdit = false,
}) {
    const [routePricing, setRoutePricing] = useState(() => {
        const defaults = emptyTourRoutePricing();
        const routeValues = Object.fromEntries(Object.keys(defaults).filter((key) => formData?.[key] !== undefined && formData?.[key] !== null).map((key) => [key, formData[key]]));
        const capacity = Number(formData?.capacidad_maxima ?? 12);
        const rawPlanned = Number(routeValues.participantes_previstos ?? defaults.participantes_previstos);
        const planned = rawPlanned <= 1 && capacity > 1 ? Math.min(10, capacity) : Math.min(rawPlanned, capacity);
        const modeloPrecio = routeValues.modelo_precio === "MANUAL" && !routeValues.precio_manual
            ? "CALCULADO"
            : (routeValues.modelo_precio ?? "CALCULADO");
        return {
            ...defaults,
            ...routeValues,
            punto_encuentro_latitud: routeValues.punto_encuentro_latitud ?? (formData?.latitud ? Number(formData.latitud) : null),
            punto_encuentro_longitud: routeValues.punto_encuentro_longitud ?? (formData?.longitud ? Number(formData.longitud) : null),
            participantes_previstos: planned,
            modelo_precio: modeloPrecio,
            precio_manual: routeValues.precio_manual ?? (formData?.precio_base ? Number(formData.precio_base) : null),
        };
    });
    const categoriaOptions = mockCategoriasTour.map((category) => ({
        value: String(category.id_categoria ?? category.id),
        label: category.nombre,
    }));
    const incluyeOptions = buildChecklistOptions(tours, "incluye");
    const noIncluyeOptions = buildChecklistOptions(tours, "no_incluye");
    const form = useForm({
        defaultValues: { ...emptyTourForm, ...formData },
        resolver: zodResolver(tourSchema),
        mode: "onChange",
    });
    const incluyeValue = form.watch("incluye");
    const noIncluyeValue = form.watch("no_incluye");
    const selectedIncluyeOptions = [...new Set([...incluyeOptions, ...parseChecklist(incluyeValue)])];
    const selectedNoIncluyeOptions = [...new Set([...noIncluyeOptions, ...parseChecklist(noIncluyeValue)])];

    useEffect(() => {
        if (open) {
            const initLat = formData?.punto_encuentro_latitud ?? (formData?.latitud ? Number(formData.latitud) : null);
            const initLon = formData?.punto_encuentro_longitud ?? (formData?.longitud ? Number(formData.longitud) : null);
            form.reset({
                ...emptyTourForm,
                ...formData,
                punto_encuentro_latitud: initLat,
                punto_encuentro_longitud: initLon,
            });
            const defaults = emptyTourRoutePricing();
            const routeValues = Object.fromEntries(Object.keys(defaults).filter((key) => formData?.[key] !== undefined && formData?.[key] !== null).map((key) => [key, formData[key]]));
            const capacity = Number(formData?.capacidad_maxima ?? 12);
            const rawPlanned = Number(routeValues.participantes_previstos ?? defaults.participantes_previstos);
            const planned = rawPlanned <= 1 && capacity > 1 ? Math.min(10, capacity) : Math.min(rawPlanned, capacity);
            const modeloPrecio = routeValues.modelo_precio === "MANUAL" && !routeValues.precio_manual
                ? "CALCULADO"
                : (routeValues.modelo_precio ?? "CALCULADO");
            setRoutePricing({
                ...defaults,
                ...routeValues,
                punto_encuentro_latitud: initLat,
                punto_encuentro_longitud: initLon,
                participantes_previstos: planned,
                modelo_precio: modeloPrecio,
                precio_manual: routeValues.precio_manual ?? (formData?.precio_base ? Number(formData.precio_base) : null),
            });
        }
    }, [open, formData, form]);

    const handleInvalidSubmit = (errors) => {
        const firstError = Object.values(errors)?.[0];
        const msg = firstError?.message || "Revisa los campos obligatorios marcados en el formulario (Nombre, Categoría, Punto de salida y Descripción).";
        toast.error(msg);
    };

    const handleValidSubmit = (validData) => {
        const capacity = Math.max(1, Number(validData.capacidad_maxima ?? 12));
        const rawParticipants = Number(routePricing.participantes_previstos ?? 10);
        const participants = Math.min(capacity, Math.max(1, Number.isInteger(rawParticipants) ? rawParticipants : 1));
        const minParticipants = Math.min(capacity, Math.max(1, Number(routePricing.minimo_participantes ?? 1)));

        if (routePricing.requiere_paradas && !routePricing.paradas?.length) {
            toast.error("Agrega al menos una parada al recorrido o desactiva 'Incluir paradas intermedias'.");
            return;
        }
        const validCoordinate = (value, min, max) => value !== null && value !== undefined && value !== "" && Number.isFinite(Number(value)) && Number(value) >= min && Number(value) <= max;
        const originLat = validCoordinate(routePricing.punto_encuentro_latitud, -90, 90)
            ? Number(routePricing.punto_encuentro_latitud)
            : validCoordinate(validData.punto_encuentro_latitud, -90, 90)
                ? Number(validData.punto_encuentro_latitud)
                : validCoordinate(validData.latitud, -90, 90)
                    ? Number(validData.latitud)
                    : 6.2442;
        const originLon = validCoordinate(routePricing.punto_encuentro_longitud, -180, 180)
            ? Number(routePricing.punto_encuentro_longitud)
            : validCoordinate(validData.punto_encuentro_longitud, -180, 180)
                ? Number(validData.punto_encuentro_longitud)
                : validCoordinate(validData.longitud, -180, 180)
                    ? Number(validData.longitud)
                    : -75.5812;
        const destLat = validCoordinate(routePricing.destino_latitud, -90, 90)
            ? Number(routePricing.destino_latitud)
            : validCoordinate(validData.destino_latitud, -90, 90)
                ? Number(validData.destino_latitud)
                : (validData.destino ? 6.2518 : null);
        const destLon = validCoordinate(routePricing.destino_longitud, -180, 180)
            ? Number(routePricing.destino_longitud)
            : validCoordinate(validData.destino_longitud, -180, 180)
                ? Number(validData.destino_longitud)
                : (validData.destino ? -75.5636 : null);

        const cleanedStops = (routePricing.paradas ?? [])
            .filter((stop) => String(stop.nombre ?? "").trim() || String(stop.direccion ?? "").trim())
            .map((stop, idx) => ({
                ...stop,
                nombre: String(stop.nombre || stop.direccion || `Parada ${idx + 1}`).trim(),
                direccion: String(stop.direccion || stop.nombre || "Medellín, Colombia").trim(),
                latitud: validCoordinate(stop.latitud, -90, 90) ? Number(stop.latitud) : 6.2442,
                longitud: validCoordinate(stop.longitud, -180, 180) ? Number(stop.longitud) : -75.5812,
                tiempo_permanencia_minutos: Math.max(0, Number(stop.tiempo_permanencia_minutos ?? 0)),
                costo_entrada_por_persona: stop.entrada_gratuita ? 0 : Math.max(0, Number(stop.costo_entrada_por_persona ?? 0)),
            }));

        const cleanedCosts = (routePricing.costos ?? [])
            .filter((cost) => String(cost.descripcion ?? "").trim())
            .map((cost) => ({
                ...cost,
                descripcion: String(cost.descripcion).trim(),
                valor: Math.max(0, Number(cost.valor ?? 0)),
            }));

        const marginPercent = Math.min(95, Math.max(0, Number(routePricing.margen_ganancia_porcentaje ?? 30)));
        const pricingResult = calculateColombianTourPricing({
            routeState: {
                ...routePricing,
                paradas: cleanedStops,
                costos: cleanedCosts,
                participantes_previstos: participants,
                margen_ganancia_porcentaje: marginPercent,
            },
            durationHours: Number(validData.duracion_horas || 3),
            categoryId: validData.id_categoria,
        });
        const finalPrice = pricingResult.finalPrice;
        if (!Number.isFinite(finalPrice) || finalPrice <= 0) {
            toast.error("Ingresa un precio manual válido o utiliza el precio recomendado.");
            return;
        }
        const payload = {
            ...validData,
            id_categoria: validData.id_categoria
                ? Number(validData.id_categoria)
                : null,
            ...routePricing,
            paradas: cleanedStops,
            costos: cleanedCosts,
            punto_encuentro_latitud: originLat,
            punto_encuentro_longitud: originLon,
            latitud: originLat,
            longitud: originLon,
            destino_latitud: destLat,
            destino_longitud: destLon,
            duracion_horas: Number(pricingResult.effectiveHours || validData.duracion_horas || 3),
            precio_base: Math.round(finalPrice),
            costo_estimado_por_persona: Math.round(pricingResult.estimatedCostPerPerson),
            precio_recomendado: Math.round(pricingResult.recommendedPrice),
            ganancia_estimada_por_persona: Math.round(finalPrice - pricingResult.estimatedCostPerPerson),
            participantes_previstos: participants,
            minimo_participantes: minParticipants,
            margen_ganancia_porcentaje: marginPercent,
            distancia_total_metros: routePricing.distancia_total_metros ?? (Number(routePricing.distancia_manual_km) > 0 ? Number(routePricing.distancia_manual_km) * 1000 : pricingResult.distanceKm * 1000),
            tiempo_desplazamiento_minutos: routePricing.tiempo_desplazamiento_minutos ?? (Number(routePricing.tiempo_manual_minutos) > 0 ? Number(routePricing.tiempo_manual_minutos) : null),
        };
        setFormData(payload);
        onSubmit(payload);
    };

    const toggleChecklistOption = (fieldName, otherFieldName, option, checked) => {
        const current = parseChecklist(form.getValues(fieldName));
        const next = checked
            ? [...new Set([...current, option])]
            : current.filter((item) => item !== option);
        form.setValue(fieldName, next.join("; "), { shouldDirty: true, shouldValidate: true });

        if (checked) {
            const other = parseChecklist(form.getValues(otherFieldName));
            if (other.includes(option)) {
                form.setValue(otherFieldName, other.filter((item) => item !== option).join("; "), { shouldDirty: true, shouldValidate: true });
            }
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[1000px] max-h-[92vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{isEdit ? "Editar Tour" : "Crear Nuevo Tour"}</DialogTitle>
                    <DialogDescription>
                        {isEdit ? "Actualiza la información del tour" : "Ingresa los datos del nuevo tour"}
                    </DialogDescription>
                </DialogHeader>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(handleValidSubmit, handleInvalidSubmit)} className="space-y-5 py-3">
                        {/* PASO 1: DATOS BÁSICOS Y CAPACIDAD */}
                        <div className="rounded-xl border bg-card p-5 shadow-sm space-y-4">
                            <div className="border-b pb-3">
                                <h3 className="text-base font-semibold text-foreground">1. Información General y Capacidad</h3>
                                <p className="text-xs text-muted-foreground">
                                    Define el nombre, categoría, cupo máximo, dificultad y rango de edad permitido
                                </p>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <FormField
                                    control={form.control}
                                    name="nombre"
                                    render={({ field }) => (
                                        <FormItem className="md:col-span-2">
                                            <FormLabel>Nombre del Tour *</FormLabel>
                                            <FormControl>
                                                <Input {...field} placeholder="Ej: Tour Comuna 13, Ruta Simón Bolívar..." />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="id_categoria"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Categoría *</FormLabel>
                                            <Select
                                                onValueChange={(v) => field.onChange(Number(v))}
                                                value={field.value != null ? String(field.value) : undefined}
                                            >
                                                <FormControl>
                                                    <SelectTrigger>
                                                        <SelectValue placeholder="Seleccionar categoría" />
                                                    </SelectTrigger>
                                                </FormControl>
                                                <SelectContent>
                                                    {categoriaOptions.map((opt) => (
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
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                <FormField
                                    control={form.control}
                                    name="capacidad_maxima"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Capacidad Máx. (Personas)</FormLabel>
                                            <FormControl>
                                                <Input
                                                    type="number"
                                                    min={1}
                                                    value={field.value ?? ""}
                                                    onChange={(e) =>
                                                        field.onChange(
                                                            e.target.value === "" ? "" : Number(e.target.value)
                                                        )
                                                    }
                                                    placeholder="12"
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="dificultad"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Dificultad *</FormLabel>
                                            <Select
                                                onValueChange={field.onChange}
                                                value={field.value}
                                            >
                                                <FormControl>
                                                    <SelectTrigger>
                                                        <SelectValue placeholder="Seleccionar dificultad" />
                                                    </SelectTrigger>
                                                </FormControl>
                                                <SelectContent>
                                                    {DIFICULTAD_OPTIONS.map((opt) => (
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
                                    name="edad_minima"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Edad Mínima (años)</FormLabel>
                                            <FormControl>
                                                <Input
                                                    type="number"
                                                    min={0}
                                                    value={field.value ?? ""}
                                                    onChange={(e) =>
                                                        field.onChange(
                                                            e.target.value === "" ? "" : Number(e.target.value)
                                                        )
                                                    }
                                                    placeholder="Ej: 8"
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="edad_maxima"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Edad Máxima (años)</FormLabel>
                                            <FormControl>
                                                <Input
                                                    type="number"
                                                    min={0}
                                                    value={field.value ?? ""}
                                                    onChange={(e) =>
                                                        field.onChange(
                                                            e.target.value === "" ? "" : Number(e.target.value)
                                                        )
                                                    }
                                                    placeholder="Ej: 80"
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            </div>
                        </div>

                        {/* PASOS 2 Y 3: RUTA Y COSTOS DE INGENIERÍA */}
                        <TourRoutePricingSection
                            form={form}
                            value={routePricing}
                            onChange={setRoutePricing}
                            active={open}
                            schemaAvailable={routeSchemaAvailable}
                            tourId={tourId}
                        />

                        {/* PASO 4: DETALLES, SERVICIOS Y POLÍTICAS */}
                        <div className="rounded-xl border bg-card p-5 shadow-sm space-y-4">
                            <div className="border-b pb-3">
                                <h3 className="text-base font-semibold text-foreground">4. Descripción, Servicios Incluidos y Políticas</h3>
                                <p className="text-xs text-muted-foreground">
                                    Detalla qué incluye la experiencia, recomendaciones para el turista y el estado de publicación
                                </p>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <FormField
                                    control={form.control}
                                    name="descripcion"
                                    render={({ field }) => (
                                        <FormItem className="md:col-span-2">
                                            <FormLabel>Descripción de la experiencia *</FormLabel>
                                            <FormControl>
                                                <Textarea
                                                    {...field}
                                                    placeholder="Describe qué vivirán los turistas durante el recorrido..."
                                                    rows={3}
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="incluye"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Qué Incluye</FormLabel>
                                            <MultiSelectChecklist
                                                label="Servicios incluidos"
                                                options={selectedIncluyeOptions}
                                                selected={parseChecklist(field.value)}
                                                onToggle={(option, checked) => toggleChecklistOption("incluye", "no_incluye", option, checked)}
                                            />
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="no_incluye"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Qué No Incluye</FormLabel>
                                            <MultiSelectChecklist
                                                label="Servicios no incluidos"
                                                options={selectedNoIncluyeOptions}
                                                selected={parseChecklist(field.value)}
                                                onToggle={(option, checked) => toggleChecklistOption("no_incluye", "incluye", option, checked)}
                                            />
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="recomendaciones"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Recomendaciones para el turista</FormLabel>
                                            <FormControl>
                                                <Textarea
                                                    {...field}
                                                    placeholder="Zapatos cómodos, gorra, bloqueador solar, agua..."
                                                    rows={2}
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="politica_cancelacion"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Política de Cancelación</FormLabel>
                                            <FormControl>
                                                <Textarea
                                                    {...field}
                                                    placeholder="Cancelación gratuita con 24h o 48h de antelación..."
                                                    rows={2}
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="estado"
                                    render={({ field }) => (
                                        <FormItem className="md:col-span-2">
                                            <FormLabel>Estado del Tour</FormLabel>
                                            <Select
                                                onValueChange={field.onChange}
                                                value={field.value}
                                            >
                                                <FormControl>
                                                    <SelectTrigger>
                                                        <SelectValue placeholder="Seleccionar estado" />
                                                    </SelectTrigger>
                                                </FormControl>
                                                <SelectContent>
                                                    {ESTADO_TOUR_OPTIONS.map((opt) => (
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
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                                Cancelar
                            </Button>
                            <Button type="submit" disabled={routeSchemaAvailable === false}>
                                {isEdit ? "Guardar Cambios" : "Crear Tour"}
                            </Button>
                        </DialogFooter>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
}
