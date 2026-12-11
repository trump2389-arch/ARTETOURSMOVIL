import { useEffect, useRef, useState } from "react";
import { useForm, useFieldArray } from "react-hook-form";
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
import { PhoneInput, NumericInput } from "@/shared/components/PhoneInput";
import { BirthDateSelect } from "@/shared/components/BirthDateSelect";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/shared/components/ui/select";
import { Button } from "@/shared/components/ui/button";
import { Textarea } from "@/shared/components/ui/textarea";
import { Switch } from "@/shared/components/ui/switch";
import {
    Form,
    FormField,
    FormItem,
    FormLabel,
    FormControl,
    FormMessage,
} from "@/shared/components/ui/form";
import { FormStepIndicator } from "@/shared/components/ui/form-step-indicator";
import { guideSchema } from "../validations/guideValidation";
import { IDIOMA_OPTIONS, CERTIFICACION_OPTIONS, GUIDE_SPECIALTY_OPTIONS, emptyGuideForm } from "../guideServices";
import { api, isApiConfigured } from "@/shared/lib/api";
import {
    TIPO_DOCUMENTO_OPTIONS,
    GENERO_OPTIONS,
    NATIONALITY_OPTIONS,
    NIVEL_IDIOMA_OPTIONS,
    ESTADO_USUARIO_OPTIONS,
} from "@/shared/constants/dbEnums";
import { COUNTRY_OPTIONS, getCitiesForCountry } from "@/shared/constants/locationOptions";
import { FileText, Image as ImageIcon, Upload, X, Plus } from "lucide-react";

const GUIDE_STEPS = [
    "Identificación y usuario",
    "Profesionales",
    "Idiomas",
    "Subir certificaciones de idiomas",
];

const GUIDE_TEXT_FIELDS = [
    "firstName",
    "lastName",
    "correo",
    "password",
    "telefono",
    "numero_documento",
    "fecha_nacimiento",
    "nacionalidad",
    "pais_residencia",
    "ciudad_residencia",
    "direccion",
    "especialidad",
    "certificaciones",
    "foto_url",
    "biografia",
];

function normalizeGuideFormData(data) {
    const normalized = { ...emptyGuideForm, ...data };
    for (const field of GUIDE_TEXT_FIELDS) {
        const value = normalized[field];
        normalized[field] = typeof value === "string" || typeof value === "number" ? String(value) : "";
    }
    if (
        ESTADO_USUARIO_OPTIONS.some((option) => option.value === normalized.nacionalidad) ||
        normalized.nacionalidad === "Colombiano" ||
        normalized.nacionalidad === "Colombiana"
    ) {
        normalized.nacionalidad = "";
    }
    normalized.tipo_documento = TIPO_DOCUMENTO_OPTIONS.some((option) => option.value === normalized.tipo_documento)
        ? normalized.tipo_documento
        : "";
    normalized.especialidad = GUIDE_SPECIALTY_OPTIONS.some((option) => option.value === normalized.especialidad)
        ? normalized.especialidad
        : "";
    normalized.genero = GENERO_OPTIONS.some((option) => option.value === normalized.genero)
        ? normalized.genero
        : "";
    normalized.idiomas = Array.isArray(normalized.idiomas) ? normalized.idiomas : [];
    normalized.certificaciones_puente = Array.isArray(normalized.certificaciones_puente)
        ? normalized.certificaciones_puente
        : [];
    return normalized;
}

export function GuideCreateEditDialog({
    open,
    onOpenChange,
    formData,
    setFormData,
    onSubmit,
    isEdit = false,
}) {
    const form = useForm({
        resolver: zodResolver(guideSchema),
        defaultValues: formData,
        mode: "onSubmit",
    });
    const { reset } = form;
    const selectedCountry = form.watch("pais_residencia");
    const selectedCity = form.watch("ciudad_residencia");
    const selectedExperienceYears = form.watch("experiencia_anios");
    const cityOptions = getCitiesForCountry(selectedCountry, selectedCity);

    const {
        fields: idiomaFields,
        append: appendIdioma,
        remove: removeIdioma,
    } = useFieldArray({
        control: form.control,
        name: "idiomas",
    });

    const {
        fields: certFields,
        append: appendCert,
        remove: removeCert,
    } = useFieldArray({
        control: form.control,
        name: "certificaciones_puente",
    });

    const [currentStep, setCurrentStep] = useState(0);
    const [idiomaOptions, setIdiomaOptions] = useState(IDIOMA_OPTIONS);
    const [idiomasLoadError, setIdiomasLoadError] = useState("");
    const photoInputRef = useRef(null);
    const certificateInputRef = useRef(null);

    useEffect(() => {
        if (!open || isEdit) return;
        form.setValue("numero_documento", "", { shouldDirty: false, shouldValidate: false });
        setFormData?.((previous) => ({ ...previous, numero_documento: "" }));
    }, [open, isEdit, form.setValue, setFormData]);

    useEffect(() => {
        if (!open || !isApiConfigured) return;
        let active = true;

        api.get("/languages")
            .then((languages) => {
                if (!active || !Array.isArray(languages)) return;
                setIdiomaOptions(languages.map((language) => ({
                    value: Number(language.id_idioma),
                    label: language.nombre,
                })));
                setIdiomasLoadError("");
            })
            .catch(() => {
                if (active) setIdiomasLoadError("No se pudo cargar la lista desde la base; se muestran las opciones disponibles.");
            });

        return () => {
            active = false;
        };
    }, [open]);

    useEffect(() => {
        if (open) {
            // New guides always start from a clean form; edits preserve the selected guide.
            const normalizedData = normalizeGuideFormData(isEdit ? formData : emptyGuideForm);
            if (!isEdit) {
                normalizedData.experiencia_anios = "";
                normalizedData.foto_url = "";
                normalizedData.certificaciones = "";
                normalizedData.biografia = "";
            }
            reset(normalizedData);
            setFormData?.(normalizedData);
            setCurrentStep(0);
        }
    }, [open, isEdit, reset, setFormData]);

    const STEP_REQUIRED_FIELDS = [
        ["tipo_documento", "numero_documento", "firstName", "lastName", "correo", "password", "telefono", "fecha_nacimiento", "genero"],
        [],
        [],
        [],
    ];
    const nextStep = async (e) => {
        e?.preventDefault?.();
        e?.stopPropagation?.();
        if (currentStep === 0 && !isEdit) {
            const passVal = String(form.getValues("password") ?? "").trim();
            if (passVal.length < 8) {
                form.setError("password", {
                    type: "manual",
                    message: "Ingresa una contraseña de al menos 8 caracteres para que el guía pueda iniciar sesión.",
                });
                return;
            }
        }
        const valid = await form.trigger(STEP_REQUIRED_FIELDS[currentStep]);
        if (valid) setCurrentStep((step) => Math.min(step + 1, GUIDE_STEPS.length - 1));
    };
    const prevStep = () => setCurrentStep((s) => Math.max(s - 1, 0));
    const isLastStep = currentStep === GUIDE_STEPS.length - 1;
    const isFirstStep = currentStep === 0;

    const handleSubmit = form.handleSubmit(async (datos) => {
        const idiomasLimpios = (datos.idiomas ?? []).filter(
            (i) => i && Number(i.id_idioma) > 0 && i.nivel
        );
        const certificacionesLimpias = (datos.certificaciones_puente ?? []).filter(
            (c) => c && Number(c.id_certificacion) > 0
        );
        const payload = {
            ...datos,
            idiomas: idiomasLimpios,
            certificaciones_puente: certificacionesLimpias,
        };
        await onSubmit(payload);
    });

    const onSyncChange = (name, value) => {
        setFormData?.((prev) => ({ ...prev, [name]: value }));
    };

    const renderStepUser = () => (
        <div className="space-y-1 pt-2">
            <div className="grid grid-cols-2 gap-4">
                <FormField
                    control={form.control}
                    name="firstName"
                    render={({ field }) => (
                        <FormItem className="min-w-0">
                            <FormLabel>Nombre *</FormLabel>
                            <FormControl>
                                <Input
                                    {...field}
                                    placeholder="Juan"
                                    onChange={(e) => {
                                        field.onChange(e);
                                        onSyncChange("firstName", e.target.value);
                                    }}
                                />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />
                <FormField
                    control={form.control}
                    name="lastName"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>Apellido *</FormLabel>
                            <FormControl>
                                <Input
                                    {...field}
                                    placeholder="Pérez"
                                    onChange={(e) => {
                                        field.onChange(e);
                                        onSyncChange("lastName", e.target.value);
                                    }}
                                />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />
                <FormField
                    control={form.control}
                    name="correo"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>Correo Electrónico *</FormLabel>
                            <FormControl>
                                <Input
                                    type="text"
                                    inputMode="email"
                                    autoComplete="email"
                                    {...field}
                                    placeholder="juan@artetours.com"
                                    onChange={(e) => {
                                        field.onChange(e);
                                        onSyncChange("correo", e.target.value);
                                    }}
                                />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />
                <FormField
                    control={form.control}
                    name="telefono"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>Teléfono</FormLabel>
                            <FormControl>
                                <PhoneInput
                                    name={field.name}
                                    value={field.value}
                                    onBlur={field.onBlur}
                                    onChange={(next) => {
                                        field.onChange(next);
                                        onSyncChange("telefono", next);
                                    }}
                                />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />
                <FormField
                    control={form.control}
                    name="password"
                    render={({ field }) => (
                        <FormItem className="col-span-2">
                            <FormLabel>
                                {isEdit ? "Nueva Contraseña de Acceso (opcional)" : "Contraseña de Acceso del Guía *"}
                            </FormLabel>
                            <FormControl>
                                <Input
                                    type="password"
                                    autoComplete="new-password"
                                    {...field}
                                    value={field.value ?? ""}
                                    placeholder={isEdit ? "Dejar en blanco para mantener la contraseña actual..." : "Mínimo 8 caracteres para que el guía inicie sesión..."}
                                    onChange={(e) => {
                                        field.onChange(e);
                                        onSyncChange("password", e.target.value);
                                    }}
                                />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />
            </div>
        </div>
    );

    const renderStepIdentificacion = () => (
        <div className="space-y-1 pt-2">
            <h3 className="font-semibold text-base mb-3">
                Paso 1 · {GUIDE_STEPS[0]}
            </h3>
            <div className="grid grid-cols-2 gap-4">
                <FormField
                    control={form.control}
                    name="tipo_documento"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>Tipo de Documento *</FormLabel>
                            <Select
                                onValueChange={(value) => {
                                    field.onChange(value);
                                    onSyncChange("tipo_documento", value);
                                }}
                                value={TIPO_DOCUMENTO_OPTIONS.some((option) => option.value === field.value) ? field.value : undefined}
                            >
                                <FormControl>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Seleccionar tipo de documento..." />
                                    </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                    {TIPO_DOCUMENTO_OPTIONS.map((opt) => (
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
                    name="numero_documento"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>Número de Documento *</FormLabel>
                            <FormControl>
                                <NumericInput
                                    name={field.name}
                                    onBlur={field.onBlur}
                                    value={field.value}
                                    alphanumeric={form.watch("tipo_documento") === "PASAPORTE"}
                                    maxLength={20}
                                    placeholder="Escribe el número de documento"
                                    onChange={field.onChange}
                                />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />
                <div className="col-span-2">
                    {renderStepUser()}
                </div>
                <FormField
                    control={form.control}
                    name="fecha_nacimiento"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>Fecha de Nacimiento *</FormLabel>
                            <FormControl>
                                <BirthDateSelect
                                    value={field.value ?? ""}
                                    onChange={(val) => {
                                        field.onChange(val);
                                        onSyncChange("fecha_nacimiento", val);
                                    }}
                                />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />
                <FormField
                    control={form.control}
                    name="genero"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>Género</FormLabel>
                            <Select
                                onValueChange={(value) => {
                                    field.onChange(value);
                                    onSyncChange("genero", value);
                                }}
                                value={GENERO_OPTIONS.some((option) => option.value === field.value) ? field.value : undefined}
                            >
                                <FormControl>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Seleccionar género..." />
                                    </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                    {GENERO_OPTIONS.map((opt) => (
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
                    name="nacionalidad"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>Nacionalidad</FormLabel>
                            <Select
                                value={NATIONALITY_OPTIONS.some((option) => option.value === field.value) ? field.value : undefined}
                                onValueChange={(value) => {
                                    field.onChange(value);
                                    onSyncChange("nacionalidad", value);
                                }}
                            >
                                <FormControl>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Seleccionar nacionalidad..." />
                                    </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                    {NATIONALITY_OPTIONS.map((option) => (
                                        <SelectItem key={option.value} value={option.value}>
                                            {option.label}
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
                    name="pais_residencia"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>País de Residencia</FormLabel>
                            <Select
                                value={field.value || undefined}
                                onValueChange={(value) => {
                                    field.onChange(value);
                                    form.setValue("ciudad_residencia", "");
                                    onSyncChange("pais_residencia", value);
                                    onSyncChange("ciudad_residencia", "");
                                }}
                            >
                                <FormControl>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Seleccionar país..." />
                                    </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                    {COUNTRY_OPTIONS.map((option) => (
                                        <SelectItem key={option.value} value={option.value}>
                                            {option.label}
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
                    name="ciudad_residencia"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>Ciudad de Residencia</FormLabel>
                            <Select
                                value={field.value || undefined}
                                onValueChange={(value) => {
                                    field.onChange(value);
                                    onSyncChange("ciudad_residencia", value);
                                }}
                                disabled={!selectedCountry || cityOptions.length === 0}
                            >
                                <FormControl>
                                    <SelectTrigger>
                                        <SelectValue placeholder={selectedCountry ? "Seleccionar ciudad..." : "Selecciona primero un país..."} />
                                    </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                    {cityOptions.map((city) => (
                                        <SelectItem key={city} value={city}>
                                            {city}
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
                    name="direccion"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>Dirección</FormLabel>
                            <FormControl>
                                <Input
                                    {...field}
                                    placeholder="Carrera 70 #1-100, El Poblado"
                                    maxLength={255}
                                    onChange={(e) => {
                                        field.onChange(e);
                                        onSyncChange("direccion", e.target.value);
                                    }}
                                />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />
            </div>
        </div>
    );

    const renderStepProfesional = () => (
        <div className="space-y-1 pt-2">
            <h3 className="font-semibold text-base mb-3">
                Paso 2 · {GUIDE_STEPS[1]}
            </h3>
            <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                    control={form.control}
                    name="especialidad"
                    render={({ field }) => (
                        <FormItem className="col-span-2">
                            <FormLabel>Especialidad Principal</FormLabel>
                            <Select
                                value={GUIDE_SPECIALTY_OPTIONS.some((option) => option.value === field.value) ? field.value : undefined}
                                onValueChange={(value) => {
                                    field.onChange(value);
                                    onSyncChange("especialidad", value);
                                }}
                            >
                                <FormControl>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Seleccionar especialidad..." />
                                    </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                    {GUIDE_SPECIALTY_OPTIONS.map((option) => (
                                        <SelectItem key={option.value} value={option.value}>
                                            {option.label}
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
                    name="experiencia_anios"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>Años de Experiencia</FormLabel>
                            <Select
                                value={selectedExperienceYears !== "" && selectedExperienceYears != null ? String(selectedExperienceYears) : undefined}
                                onValueChange={(value) => {
                                    form.setValue("experiencia_anios", Number(value), { shouldDirty: true, shouldValidate: true });
                                    onSyncChange("experiencia_anios", value);
                                }}
                            >
                                <FormControl>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Seleccionar años..." />
                                    </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                    {Array.from({ length: 61 }, (_, years) => (
                                        <SelectItem key={years} value={String(years)}>
                                            {years} {years === 1 ? "año" : "años"}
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
                    name="foto_url"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>Foto de perfil</FormLabel>
                            <FormControl>
                                <div
                                    className="relative flex min-h-[150px] w-full min-w-0 flex-col items-center justify-center overflow-hidden rounded-lg border-2 border-dashed border-muted-foreground/40 bg-muted/10 px-3 py-3 text-center transition-colors hover:border-primary/60 hover:bg-primary/5"
                                    onDragOver={(event) => event.preventDefault()}
                                    onDrop={(event) => {
                                        event.preventDefault();
                                        const file = event.dataTransfer.files?.[0];
                                        if (!file?.type.startsWith("image/")) return;
                                        field.onChange(file.name);
                                        onSyncChange("foto_url", file.name);
                                    }}
                                >
                                    <ImageIcon className="mx-auto mb-2 h-8 w-8 text-primary" />
                                    <p className="text-sm font-medium">Arrastra y suelta una foto</p>
                                    <p className="mt-1 text-xs text-muted-foreground">JPG, PNG, WEBP u otro formato de imagen</p>
                                    <Button
                                        type="button"
                                        className="mt-3 h-8 px-3 text-xs"
                                        onClick={() => photoInputRef.current?.click()}
                                    >
                                        <Upload className="h-4 w-4" />
                                        Selecciona un archivo
                                    </Button>
                                    <Input
                                        ref={photoInputRef}
                                        type="file"
                                        accept="image/*"
                                        className="hidden"
                                        aria-label="Seleccionar foto de perfil"
                                        onChange={(e) => {
                                            const file = e.target.files?.[0];
                                            field.onChange(file?.name ?? "");
                                            onSyncChange("foto_url", file?.name ?? "");
                                        }}
                                    />
                                    {field.value && <p className="mt-2 max-w-full break-all text-xs text-muted-foreground">Archivo seleccionado: {field.value}</p>}
                                </div>
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />
                <FormField
                    control={form.control}
                    name="biografia"
                    render={({ field }) => (
                        <FormItem className="col-span-2">
                            <FormLabel>Biografía</FormLabel>
                            <FormControl>
                                <Textarea
                                    {...field}
                                    value={field.value ?? ""}
                                    placeholder="Breve descripción profesional, experiencia y áreas de interés..."
                                    rows={4}
                                    onChange={(e) => {
                                        field.onChange(e);
                                        onSyncChange("biografia", e.target.value);
                                    }}
                                />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />
            </div>
        </div>
    );

    const renderStepIdiomas = () => (
        <div className="space-y-1 pt-2">
            <h3 className="font-semibold text-base mb-3">
                Paso 3 · {GUIDE_STEPS[2]}
            </h3>
            <div className="space-y-3">
                {idiomaFields.map((fieldItem, index) => (
                    <div
                        key={fieldItem.id}
                        className="grid grid-cols-[1fr_1fr_auto] gap-3 items-end p-3 border rounded-lg bg-muted/20"
                    >
                        <FormField
                            control={form.control}
                            name={`idiomas.${index}.id_idioma`}
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Idioma *</FormLabel>
                                    <Select
                                        onValueChange={(value) => {
                                            field.onChange(Number(value));
                                        }}
                                        value={
                                            field.value
                                                ? String(field.value)
                                                : undefined
                                        }
                                    >
                                        <FormControl>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Seleccionar idioma" />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            {idiomaOptions.map((opt) => (
                                                <SelectItem
                                                    key={opt.value}
                                                    value={String(opt.value)}
                                                >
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
                            name={`idiomas.${index}.nivel`}
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Nivel *</FormLabel>
                                    <Select
                                        onValueChange={field.onChange}
                                        value={field.value || undefined}
                                    >
                                        <FormControl>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Seleccionar nivel" />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            {NIVEL_IDIOMA_OPTIONS.map((opt) => (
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
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => removeIdioma(index)}
                            className="h-10 w-10 text-destructive hover:text-destructive"
                            aria-label="Quitar idioma"
                        >
                            <X className="h-4 w-4" />
                        </Button>
                    </div>
                ))}
                {idiomasLoadError && (
                    <p className="text-xs text-muted-foreground">{idiomasLoadError}</p>
                )}
                <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                        appendIdioma({ id_idioma: "", nivel: "" })
                    }
                    className="w-full"
                >
                    <Plus className="h-4 w-4 mr-2" />
                    Agregar Idioma
                </Button>
            </div>
        </div>
    );

    const parseCertificateFiles = (raw) =>
        String(raw ?? "")
            .split(",")
            .map((name) => name.trim())
            .filter(Boolean);

    const isAllowedCertificateFile = (file) =>
        Boolean(
            file &&
            (file.type === "application/pdf" ||
                file.type?.startsWith("image/") ||
                /\.(pdf|jpe?g|png|webp|gif)$/i.test(file.name ?? ""))
        );

    const renderStepCertificaciones = () => (
        <div className="space-y-4 pt-2">
            <h3 className="font-semibold text-base mb-3">Paso 4 · {GUIDE_STEPS[3]}</h3>
            <FormField
                control={form.control}
                name="certificaciones"
                render={({ field }) => {
                    const currentFiles = parseCertificateFiles(field.value);
                    const addFiles = (fileList) => {
                        const incoming = Array.from(fileList ?? [])
                            .filter(isAllowedCertificateFile)
                            .map((f) => f.name.trim())
                            .filter(Boolean);
                        if (incoming.length === 0) return;
                        const merged = Array.from(new Set([...currentFiles, ...incoming]));
                        const nextValue = merged.join(", ");
                        field.onChange(nextValue);
                        onSyncChange("certificaciones", nextValue);
                    };
                    const removeFile = (nameToRemove) => {
                        const nextFiles = currentFiles.filter((name) => name !== nameToRemove);
                        const nextValue = nextFiles.join(", ");
                        field.onChange(nextValue);
                        onSyncChange("certificaciones", nextValue);
                    };

                    return (
                        <FormItem className="min-w-0">
                            <FormLabel>Subir certificaciones de idiomas (PDF o imágenes)</FormLabel>
                            <FormControl>
                                <div className="space-y-3">
                                    <div
                                        className="relative flex min-h-[160px] w-full min-w-0 flex-col items-center justify-center overflow-hidden rounded-lg border-2 border-dashed border-muted-foreground/40 bg-muted/10 px-4 py-4 text-center transition-colors hover:border-primary/60 hover:bg-primary/5"
                                        onDragOver={(event) => event.preventDefault()}
                                        onDrop={(event) => {
                                            event.preventDefault();
                                            addFiles(event.dataTransfer.files);
                                        }}
                                    >
                                        <FileText className="mb-2 h-8 w-8 text-primary" />
                                        <p className="text-sm font-medium">Arrastra tus archivos PDF o imágenes aquí</p>
                                        <p className="mt-1 text-xs text-muted-foreground">Puedes seleccionar varios archivos (PDF, JPG, PNG, WEBP)</p>
                                        <Button type="button" className="mt-3 h-8 px-3 text-xs" onClick={() => certificateInputRef.current?.click()}>
                                            <Upload className="h-4 w-4" />
                                            Seleccionar archivos
                                        </Button>
                                        <Input
                                            ref={certificateInputRef}
                                            type="file"
                                            multiple
                                            accept="application/pdf,image/*,.pdf,.jpg,.jpeg,.png,.webp"
                                            className="hidden"
                                            aria-label="Seleccionar archivos PDF o imágenes de certificación"
                                            onChange={(event) => {
                                                addFiles(event.target.files);
                                                event.currentTarget.value = "";
                                            }}
                                        />
                                    </div>
                                    {currentFiles.length > 0 && (
                                        <div className="space-y-2 rounded-lg border bg-muted/20 p-3">
                                            <div className="flex items-center justify-between">
                                                <span className="text-xs font-medium text-muted-foreground">
                                                    Archivos seleccionados ({currentFiles.length})
                                                </span>
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="sm"
                                                    className="h-6 px-2 text-xs text-destructive hover:text-destructive"
                                                    onClick={() => {
                                                        field.onChange("");
                                                        onSyncChange("certificaciones", "");
                                                    }}
                                                >
                                                    Quitar todos
                                                </Button>
                                            </div>
                                            <ul className="space-y-1.5">
                                                {currentFiles.map((fileName) => {
                                                    const isPdf = /\.pdf$/i.test(fileName);
                                                    return (
                                                        <li
                                                            key={fileName}
                                                            className="flex items-center justify-between gap-2 rounded-md border bg-background px-2.5 py-1.5 text-xs"
                                                        >
                                                            <div className="flex min-w-0 items-center gap-2">
                                                                {isPdf ? (
                                                                    <FileText className="h-4 w-4 shrink-0 text-primary" />
                                                                ) : (
                                                                    <ImageIcon className="h-4 w-4 shrink-0 text-primary" />
                                                                )}
                                                                <span className="truncate">{fileName}</span>
                                                            </div>
                                                            <Button
                                                                type="button"
                                                                variant="ghost"
                                                                size="icon"
                                                                className="h-6 w-6 shrink-0 text-muted-foreground hover:text-destructive"
                                                                onClick={() => removeFile(fileName)}
                                                                aria-label={`Quitar ${fileName}`}
                                                            >
                                                                <X className="h-3.5 w-3.5" />
                                                            </Button>
                                                        </li>
                                                    );
                                                })}
                                            </ul>
                                        </div>
                                    )}
                                </div>
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    );
                }}
            />
            <FormField
                control={form.control}
                name="estado"
                render={({ field }) => (
                    <FormItem>
                        <FormLabel>Estado de Usuario *</FormLabel>
                        <Select
                            onValueChange={(value) => {
                                field.onChange(value);
                                onSyncChange("estado", value);
                            }}
                            value={field.value}
                        >
                            <FormControl>
                                <SelectTrigger>
                                    <SelectValue placeholder="Seleccionar estado..." />
                                </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                                {ESTADO_USUARIO_OPTIONS.map((option) => (
                                    <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <FormMessage />
                    </FormItem>
                )}
            />
        </div>
    );

    const renderCurrentStep = () => {
        switch (currentStep) {
            case 0: return renderStepIdentificacion();
            case 1: return renderStepProfesional();
            case 2: return renderStepIdiomas();
            case 3: return renderStepCertificaciones();
            default: return null;
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[820px] max-h-[92vh] flex flex-col p-0 gap-0">
                <div className="px-6 py-4 border-b">
                    <DialogHeader className="text-left mb-4">
                        <DialogTitle>{isEdit ? "Editar Guía" : "Crear Nuevo Guía"}</DialogTitle>
                        <DialogDescription>
                            {isEdit
                                ? "Actualiza la información del guía paso a paso"
                                : "Ingresa los datos del nuevo guía en 4 pasos"}
                        </DialogDescription>
                    </DialogHeader>
                    <FormStepIndicator steps={GUIDE_STEPS} currentStep={currentStep} />
                </div>

                <Form {...form}>
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                        }}
                        className="flex-1 flex flex-col min-h-0"
                    >
                        <div key={currentStep} className="flex-1 overflow-y-auto px-6 py-5">
                            {renderCurrentStep()}
                        </div>

                        <DialogFooter className="px-6 py-4 border-t bg-background justify-between">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => onOpenChange(false)}
                            >
                                Cancelar
                            </Button>
                            <div className="flex items-center gap-2">
                                {!isFirstStep && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={prevStep}
                                    >
                                        Anterior
                                    </Button>
                                )}
                                {!isLastStep ? (
                                    <Button key="btn-next-step" type="button" onClick={nextStep}>
                                        Siguiente
                                    </Button>
                                ) : (
                                    <Button
                                        key="btn-submit-guide"
                                        type="button"
                                        disabled={form.formState.isSubmitting}
                                        onClick={() => handleSubmit()}
                                    >
                                        {form.formState.isSubmitting ? "Guardando..." : isEdit ? "Guardar Cambios" : "Crear Guía"}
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
