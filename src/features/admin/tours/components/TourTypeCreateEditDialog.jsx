import { useEffect, useMemo, useState } from "react";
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
import { Input } from "@/shared/components/ui/input";
import { Textarea } from "@/shared/components/ui/textarea";
import { Switch } from "@/shared/components/ui/switch";
import { Button } from "@/shared/components/ui/button";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/shared/components/ui/select";
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormDescription,
    FormMessage,
} from "@/shared/components/ui/form";
import { FormStepIndicator } from "@/shared/components/ui/form-step-indicator";
import { ArrowLeft, Plus } from "lucide-react";
import { tourTypeSchema } from "../validations/tourValidation";
import { mockCategoriasTour } from "../tourServices";

const CREATE_NEW_OPTION = "__CREATE_NEW_CATEGORY__";
const TOUR_TYPE_STEPS = ["Selección o nombre", "Descripción y estado"];

const MAIN_CATEGORIES = [
    { nombre: "Cultura", descripcion: "Experiencias culturales y expresiones tradicionales" },
    { nombre: "Historia", descripcion: "Recorridos por lugares históricos" },
    { nombre: "Gastronomía", descripcion: "Experiencias gastronómicas" },
    { nombre: "Aventura", descripcion: "Actividades de aventura y naturaleza" },
    { nombre: "Arte", descripcion: "Recorridos relacionados con arte y expresiones urbanas" },
];

const MAIN_CATEGORY_NAMES = MAIN_CATEGORIES.map((c) => c.nombre);

export function TourTypeCreateEditDialog({
    open,
    onOpenChange,
    formData,
    setFormData,
    onSubmit,
    categories = [],
    isEdit = false,
}) {
    const form = useForm({
        resolver: zodResolver(tourTypeSchema),
        defaultValues: formData,
        mode: "onSubmit",
    });

    const [isCustomName, setIsCustomName] = useState(false);
    const [currentStep, setCurrentStep] = useState(0);

    const categoryNameOptions = useMemo(() => {
        const source = Array.isArray(categories) && categories.length > 0 ? categories : mockCategoriasTour;
        const sorted = [...source].sort(
            (a, b) => Number(a.id_categoria ?? a.id ?? 0) - Number(b.id_categoria ?? b.id ?? 0)
        );
        const fromDb = sorted
            .map((c) => String(c.nombre ?? c.name ?? "").trim())
            .filter(Boolean);
        // Las 5 categorías principales siempre se mantienen en la lista desplegable aunque se eliminen de la tabla
        return Array.from(new Set([...MAIN_CATEGORY_NAMES, ...fromDb]));
    }, [categories]);

    useEffect(() => {
        if (!open) return;
        form.reset(formData);
        setCurrentStep(0);
        const currentName = String(formData?.nombre ?? "").trim();
        if (currentName && !categoryNameOptions.includes(currentName)) {
            setIsCustomName(true);
        } else {
            setIsCustomName(false);
        }
        // Solo inicializar al abrir el diálogo para no sobrescribir el modo de nueva categoría mientras se edita.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    const nextStep = async (e) => {
        e?.preventDefault?.();
        e?.stopPropagation?.();
        const valid = await form.trigger(["nombre"]);
        if (valid) setCurrentStep((s) => Math.min(s + 1, TOUR_TYPE_STEPS.length - 1));
    };
    const prevStep = () => setCurrentStep((s) => Math.max(s - 1, 0));
    const isFirstStep = currentStep === 0;
    const isLastStep = currentStep === TOUR_TYPE_STEPS.length - 1;

    const handleSubmit = form.handleSubmit(async (datos) => {
        await onSubmit(datos);
    });

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[580px] max-h-[90vh] flex flex-col p-0 gap-0">
                <div className="px-6 py-4 border-b">
                    <DialogHeader className="text-left mb-4">
                        <DialogTitle>
                            {isEdit ? "Editar Categoría de Tour" : "Crear Nueva Categoría de Tour"}
                        </DialogTitle>
                        <DialogDescription>
                            {isEdit
                                ? "Actualiza la información de la categoría paso a paso"
                                : "Ingresa los datos de la categoría en 2 pasos"}
                        </DialogDescription>
                    </DialogHeader>
                    <FormStepIndicator steps={TOUR_TYPE_STEPS} currentStep={currentStep} onStepClick={setCurrentStep} />
                </div>

                <Form {...form}>
                    <form onSubmit={(e) => e.preventDefault()} className="flex flex-col flex-1 min-h-0">
                        <div key={currentStep} className="flex-1 overflow-y-auto px-6 py-5">
                            {currentStep === 0 && (
                                <div className="space-y-4">
                                    <h3 className="font-semibold text-base mb-1">
                                        Paso 1 · {TOUR_TYPE_STEPS[0]}
                                    </h3>
                                    <FormField
                                        control={form.control}
                                        name="nombre"
                                        render={({ field }) => (
                                            <FormItem>
                                                <div className="flex items-center justify-between">
                                                    <FormLabel>Nombre de categoría *</FormLabel>
                                                    {isCustomName && (
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="sm"
                                                            className="h-6 px-2 text-xs text-primary hover:text-primary/80"
                                                            onClick={() => {
                                                                setIsCustomName(false);
                                                                field.onChange("");
                                                                setFormData({
                                                                    ...formData,
                                                                    nombre: "",
                                                                });
                                                            }}
                                                        >
                                                            <ArrowLeft className="h-3.5 w-3.5 mr-1" />
                                                            Volver a ver mis categorías
                                                        </Button>
                                                    )}
                                                </div>
                                                {!isCustomName ? (
                                                    <Select
                                                        value={
                                                            field.value && categoryNameOptions.includes(field.value)
                                                                ? field.value
                                                                : undefined
                                                        }
                                                        onValueChange={(value) => {
                                                            if (value === CREATE_NEW_OPTION) {
                                                                setIsCustomName(true);
                                                                field.onChange("");
                                                                setFormData({
                                                                    ...formData,
                                                                    nombre: "",
                                                                });
                                                            } else {
                                                                setIsCustomName(false);
                                                                field.onChange(value);
                                                                const preset = MAIN_CATEGORIES.find((c) => c.nombre === value);
                                                                const currentDesc = String(form.getValues("descripcion") ?? "").trim();
                                                                const isDefaultDesc = MAIN_CATEGORIES.some((c) => c.descripcion === currentDesc);
                                                                const nextDesc =
                                                                    preset && (!currentDesc || isDefaultDesc)
                                                                        ? preset.descripcion
                                                                        : currentDesc;
                                                                if (preset && (!currentDesc || isDefaultDesc)) {
                                                                    form.setValue("descripcion", nextDesc);
                                                                }
                                                                setFormData({
                                                                    ...formData,
                                                                    nombre: value,
                                                                    descripcion: nextDesc,
                                                                });
                                                            }
                                                        }}
                                                    >
                                                        <FormControl>
                                                            <SelectTrigger>
                                                                <SelectValue placeholder="Seleccionar categoría..." />
                                                            </SelectTrigger>
                                                        </FormControl>
                                                        <SelectContent>
                                                            {categoryNameOptions.map((catName) => (
                                                                <SelectItem key={catName} value={catName}>
                                                                    {catName}
                                                                </SelectItem>
                                                            ))}
                                                            <SelectItem
                                                                value={CREATE_NEW_OPTION}
                                                                className="font-semibold text-primary border-t mt-1 pt-1.5"
                                                            >
                                                                <span className="flex items-center gap-1.5">
                                                                    <Plus className="h-4 w-4" />
                                                                    Crear nueva categoría...
                                                                </span>
                                                            </SelectItem>
                                                        </SelectContent>
                                                    </Select>
                                                ) : (
                                                    <FormControl>
                                                        <Input
                                                            {...field}
                                                            value={field.value ?? ""}
                                                            autoFocus
                                                            placeholder="Escribe el nombre de la nueva categoría..."
                                                            onChange={(e) => {
                                                                field.onChange(e);
                                                                setFormData({
                                                                    ...formData,
                                                                    nombre: e.target.value,
                                                                });
                                                            }}
                                                        />
                                                    </FormControl>
                                                )}
                                                <FormMessage className="text-destructive" />
                                            </FormItem>
                                        )}
                                    />
                                </div>
                            )}

                            {currentStep === 1 && (
                                <div className="space-y-4">
                                    <h3 className="font-semibold text-base mb-1">
                                        Paso 2 · {TOUR_TYPE_STEPS[1]}
                                    </h3>
                                    <FormField
                                        control={form.control}
                                        name="descripcion"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Descripción</FormLabel>
                                                <FormControl>
                                                    <Textarea
                                                        {...field}
                                                        value={field.value ?? ""}
                                                        placeholder="Descripción de la categoría..."
                                                        rows={3}
                                                        onChange={(e) => {
                                                            field.onChange(e);
                                                            setFormData({
                                                                ...formData,
                                                                descripcion: e.target.value,
                                                            });
                                                        }}
                                                    />
                                                </FormControl>
                                                <FormMessage className="text-destructive" />
                                            </FormItem>
                                        )}
                                    />
                                    <FormField
                                        control={form.control}
                                        name="activo"
                                        render={({ field }) => (
                                            <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                                                <div className="space-y-0.5">
                                                    <FormLabel className="text-base">Activo</FormLabel>
                                                    <FormDescription>
                                                        La categoría estará disponible para los tours.
                                                    </FormDescription>
                                                </div>
                                                <FormControl>
                                                    <Switch
                                                        checked={field.value}
                                                        onCheckedChange={(checked) => {
                                                            field.onChange(checked);
                                                            setFormData({
                                                                ...formData,
                                                                activo: checked,
                                                            });
                                                        }}
                                                    />
                                                </FormControl>
                                            </FormItem>
                                        )}
                                    />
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
                                    <Button key="btn-next-tourtype" type="button" onClick={nextStep}>
                                        Siguiente
                                    </Button>
                                ) : (
                                    <Button
                                        key="btn-submit-tourtype"
                                        type="button"
                                        disabled={form.formState.isSubmitting}
                                        onClick={() => handleSubmit()}
                                    >
                                        {form.formState.isSubmitting
                                            ? "Guardando..."
                                            : isEdit ? "Guardar Cambios" : "Crear Categoría"}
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
