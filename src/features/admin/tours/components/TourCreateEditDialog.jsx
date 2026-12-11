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
import { FormStepIndicator } from "@/shared/components/ui/form-step-indicator";
import { Check, ChevronsUpDown, ImagePlus, Trash2 } from "lucide-react";
import { mockCategoriasTour, emptyTourForm, resolveTourAssetUrl } from "../tourServices";
import { TourRoutePricingSection, emptyTourRoutePricing, calculateColombianTourPricing } from "./TourRoutePricingSection";
import { tourSchema } from "../validations/tourValidation";
import { ESTADO_TOUR_OPTIONS, DIFICULTAD_OPTIONS } from "@/shared/constants/dbEnums";
import { toast } from "sonner";

const TOUR_STEPS = [
    "Información general",
    "Ruta y paradas",
    "Tarifas y precio (COP)",
    "Descripción y políticas",
];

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
    const [currentStep, setCurrentStep] = useState(0);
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
    const imagenUrlValue = form.watch("imagen_url");
    const selectedIncluyeOptions = [...new Set([...incluyeOptions, ...parseChecklist(incluyeValue)])];
    const selectedNoIncluyeOptions = [...new Set([...noIncluyeOptions, ...parseChecklist(noIncluyeValue)])];

    const handleTourImageFileChange = (event) => {
        const file = event.target.files?.[0];
        if (!file) return;
        const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif"];
        if (!allowed.includes(file.type)) {
            toast.error("Formato no permitido. Sube una imagen JPG, PNG o WEBP.");
            event.target.value = "";
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            toast.error("La imagen supera el límite de 5 MB.");
            event.target.value = "";
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result !== "string") return;
            const img = new Image();
            img.onload = () => {
                const maxWidth = 1200;
                const scale = img.width > maxWidth ? maxWidth / img.width : 1;
                const canvas = document.createElement("canvas");
                canvas.width = Math.round(img.width * scale);
                canvas.height = Math.round(img.height * scale);
                const ctx = canvas.getContext("2d");
                if (ctx) {
                    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                    const compressed = canvas.toDataURL("image/jpeg", 0.82);
                    form.setValue("imagen_url", compressed, { shouldDirty: true, shouldValidate: true });
                } else {
                    form.setValue("imagen_url", reader.result, { shouldDirty: true, shouldValidate: true });
                }
            };
            img.onerror = () => {
                form.setValue("imagen_url", reader.result, { shouldDirty: true, shouldValidate: true });
            };
            img.src = reader.result;
        };
        reader.onerror = () => toast.error("No se pudo leer el archivo de imagen.");
        reader.readAsDataURL(file);
        event.target.value = "";
    };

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
            setCurrentStep(0);
        }
    }, [open, formData, form]);

    const nextStep = async (e) => {
        e?.preventDefault?.();
        e?.stopPropagation?.();
        if (currentStep === 0) {
            const valid = await form.trigger(["nombre", "imagen_url", "id_categoria", "capacidad_maxima", "dificultad", "edad_minima", "edad_maxima"]);
            if (!valid) return;
        } else if (currentStep === 1) {
            const valid = await form.trigger(["punto_encuentro"]);
            if (!valid) return;
            if (routePricing.requiere_paradas && !routePricing.paradas?.length) {
                toast.error("Agrega al menos una parada al recorrido o desactiva 'Incluir paradas intermedias'.");
                return;
            }
        }
        setCurrentStep((s) => Math.min(s + 1, TOUR_STEPS.length - 1));
    };
    const prevStep = () => setCurrentStep((s) => Math.max(s - 1, 0));
    const isFirstStep = currentStep === 0;
    const isLastStep = currentStep === TOUR_STEPS.length - 1;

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
            <DialogContent className="sm:max-w-[960px] max-h-[92vh] flex flex-col p-0 gap-0">
                <div className="px-6 py-4 border-b">
                    <DialogHeader className="text-left mb-4">
                        <DialogTitle>{isEdit ? "Editar Tour" : "Crear Nuevo Tour"}</DialogTitle>
                        <DialogDescription>
                            {isEdit
                                ? "Actualiza la información del tour paso a paso"
                                : "Ingresa los datos del nuevo tour en 4 pasos"}
                        </DialogDescription>
                    </DialogHeader>
                    <FormStepIndicator steps={TOUR_STEPS} currentStep={currentStep} onStepClick={setCurrentStep} />
                </div>

                <Form {...form}>
                    <form
                        onSubmit={(e) => e.preventDefault()}
                        className="flex flex-col flex-1 min-h-0"
                    >
                        <div key={currentStep} className="flex-1 overflow-y-auto px-6 py-5">
                            {currentStep === 0 && (
                                <div className="space-y-4">
                                    <div>
                                        <h3 className="text-base font-semibold text-foreground">Paso 1 · Información General y Capacidad</h3>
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
                                    <FormField
                                        control={form.control}
                                        name="imagen_url"
                                        render={({ field }) => (
                                            <FormItem className="rounded-lg border border-border bg-muted/20 p-4 space-y-3">
                                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                                    <div>
                                                        <FormLabel className="text-sm font-semibold">Imagen del Tour</FormLabel>
                                                        <p className="text-xs text-muted-foreground">
                                                            Sube una foto desde tu equipo (JPG, PNG, WEBP · máx. 3 MB) o pega una URL de imagen.
                                                        </p>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <label className="inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-xs font-medium cursor-pointer hover:bg-muted transition-colors">
                                                            <ImagePlus className="h-3.5 w-3.5 text-primary" />
                                                            <span>Subir imagen</span>
                                                            <input
                                                                type="file"
                                                                accept="image/jpeg,image/png,image/webp,image/gif"
                                                                className="hidden"
                                                                onChange={handleTourImageFileChange}
                                                            />
                                                        </label>
                                                        {imagenUrlValue && (
                                                            <Button
                                                                type="button"
                                                                variant="outline"
                                                                size="sm"
                                                                className="h-8 px-2.5 text-xs text-destructive hover:text-destructive"
                                                                onClick={() => form.setValue("imagen_url", "", { shouldDirty: true, shouldValidate: true })}
                                                            >
                                                                <Trash2 className="h-3.5 w-3.5 mr-1" />
                                                                Quitar
                                                            </Button>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="flex flex-col sm:flex-row gap-3 items-start">
                                                    <div className="flex-1 w-full space-y-1.5">
                                                        <FormControl>
                                                            <Input
                                                                value={
                                                                    String(field.value ?? "").startsWith("data:image/") ||
                                                                    String(field.value ?? "").startsWith("/public/tours/")
                                                                        ? ""
                                                                        : (field.value ?? "")
                                                                }
                                                                onChange={(e) => field.onChange(e.target.value)}
                                                                placeholder={
                                                                    String(field.value ?? "").startsWith("data:image/") ||
                                                                    String(field.value ?? "").startsWith("/public/tours/")
                                                                        ? "Imagen cargada en el servidor (puedes reemplazarla subiendo otra o pegando una URL)"
                                                                        : "https://ejemplo.org/foto-del-tour.jpg"
                                                                }
                                                            />
                                                        </FormControl>
                                                        <FormMessage />
                                                    </div>
                                                    {imagenUrlValue && (
                                                        <div className="h-24 w-40 shrink-0 rounded-md overflow-hidden border bg-muted">
                                                            <img
                                                                src={resolveTourAssetUrl(imagenUrlValue)}
                                                                alt="Vista previa del tour"
                                                                className="h-full w-full object-cover"
                                                            />
                                                        </div>
                                                    )}
                                                </div>
                                            </FormItem>
                                        )}
                                    />
                                </div>
                            )}

                            {(currentStep === 1 || currentStep === 2) && (
                                <TourRoutePricingSection
                                    form={form}
                                    value={routePricing}
                                    onChange={setRoutePricing}
                                    active={open}
                                    schemaAvailable={routeSchemaAvailable}
                                    tourId={tourId}
                                    stepSection={currentStep === 1 ? "route" : "costs"}
                                />
                            )}

                            {currentStep === 3 && (
                                <div className="space-y-4">
                                    <div>
                                        <h3 className="text-base font-semibold text-foreground">Paso 4 · Descripción, Servicios Incluidos y Políticas</h3>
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
                            )}
                        </div>

                        <DialogFooter className="px-6 py-4 border-t bg-background justify-between">
                            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                                Cancelar
                            </Button>
                            <div className="flex items-center gap-2">
                                {!isFirstStep && (
                                    <Button type="button" variant="outline" onClick={prevStep}>
                                        Anterior
                                    </Button>
                                )}
                                {!isLastStep ? (
                                    <Button key="btn-next-tour" type="button" onClick={nextStep}>
                                        Siguiente
                                    </Button>
                                ) : (
                                    <Button
                                        key="btn-submit-tour"
                                        type="button"
                                        disabled={routeSchemaAvailable === false}
                                        onClick={() => form.handleSubmit(handleValidSubmit, handleInvalidSubmit)()}
                                    >
                                        {isEdit ? "Guardar Cambios" : "Crear Tour"}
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
