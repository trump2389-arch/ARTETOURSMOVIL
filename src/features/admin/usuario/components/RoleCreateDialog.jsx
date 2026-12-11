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
import { Input } from "@/shared/components/ui/input";
import { Button } from "@/shared/components/ui/button";
import { Switch } from "@/shared/components/ui/switch";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/shared/components/ui/select";
import {
    Form,
    FormField,
    FormItem,
    FormLabel,
    FormControl,
    FormMessage,
} from "@/shared/components/ui/form";
import { FormStepIndicator } from "@/shared/components/ui/form-step-indicator";
import {
    PermissionsTable,
    ROLE_PERMISSION_TEMPLATES,
    getTemplatePermissionIds,
} from "./RolesList";
import { ALL_PERMISSIONS } from "../userServices";
import { roleSchema } from "../validations/userValidation";

const ROLE_STEPS = ["Datos del rol", "Asignación de permisos"];

export function RoleCreateDialog({
    open,
    onOpenChange,
    formData,
    onSubmit,
    isEdit = false,
    existingRoles = [],
    editingRoleId = null,
}) {
    const [currentStep, setCurrentStep] = useState(0);
    const [selectedTemplate, setSelectedTemplate] = useState("NONE");
    const [permissionError, setPermissionError] = useState("");

    const form = useForm({
        resolver: zodResolver(roleSchema),
        defaultValues: formData,
        mode: "onChange",
    });

    useEffect(() => {
        if (open) {
            const initialPermIds = Array.from(
                new Set(
                    (formData?.permisosIds ?? formData?.permisos_ids ?? [])
                        .map(Number)
                        .filter((id) => Number.isFinite(id) && id > 0)
                )
            );
            form.reset({
                nombre: String(formData?.nombre ?? "").toLocaleUpperCase("es-CO"),
                descripcion: formData?.descripcion ?? "",
                activo: typeof formData?.activo === "boolean" ? formData.activo : true,
                permisosIds: initialPermIds,
            });
            setSelectedTemplate("NONE");
            setPermissionError("");
            setCurrentStep(0);
        }
    }, [open, formData, form]);

    const watchedName = form.watch("nombre") || "";
    const watchedPermisosIds = form.watch("permisosIds") || [];
    const normalizedInputName = watchedName
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim()
        .toUpperCase();

    const isDuplicateName =
        normalizedInputName.length > 0 &&
        existingRoles.some((r) => {
            if (isEdit && editingRoleId != null && Number(r.id) === Number(editingRoleId)) {
                return false;
            }
            const rName = String(r.nombre || "")
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .trim()
                .toUpperCase();
            return rName === normalizedInputName;
        });

    const isPrincipalAdminRole =
        isEdit &&
        String(formData?.nombre || "")
            .trim()
            .toUpperCase() === "ADMINISTRADOR";

    const handleApplyTemplate = (templateId) => {
        setSelectedTemplate(templateId);
        if (templateId === "NONE") {
            form.setValue("permisosIds", [], { shouldDirty: true, shouldValidate: true });
            return;
        }
        const ids = getTemplatePermissionIds(templateId, ALL_PERMISSIONS);
        form.setValue("permisosIds", ids, { shouldDirty: true, shouldValidate: true });
        if (ids.length > 0) setPermissionError("");
    };

    const nextStep = async (e) => {
        e?.preventDefault?.();
        e?.stopPropagation?.();
        if (isDuplicateName) {
            form.setError("nombre", {
                type: "manual",
                message: `Ya existe un rol registrado con el nombre "${watchedName.trim()}".`,
            });
            return;
        }
        const valid = await form.trigger(["nombre", "descripcion", "activo"]);
        if (valid) setCurrentStep((s) => Math.min(s + 1, ROLE_STEPS.length - 1));
    };

    const prevStep = () => setCurrentStep((s) => Math.max(s - 1, 0));
    const isFirstStep = currentStep === 0;
    const isLastStep = currentStep === ROLE_STEPS.length - 1;

    const handleSubmit = form.handleSubmit(async (data) => {
        if (isDuplicateName) {
            form.setError("nombre", {
                type: "manual",
                message: `Ya existe un rol registrado con el nombre "${data.nombre.trim()}".`,
            });
            setCurrentStep(0);
            return;
        }
        const uniquePermIds = Array.from(
            new Set((data.permisosIds || []).map(Number).filter((id) => Number.isFinite(id) && id > 0))
        );
        if (uniquePermIds.length === 0) {
            setPermissionError("Selecciona al menos un permiso para poder guardar el rol.");
            return;
        }
        setPermissionError("");
        const payload = {
            nombre: data.nombre.trim().toLocaleUpperCase("es-CO"),
            descripcion: data.descripcion?.trim() || "",
            activo: Boolean(data.activo),
            permisos_ids: uniquePermIds,
        };
        await onSubmit(payload);
    });

    const canSubmitRole =
        watchedName.trim().length >= 2 &&
        !isDuplicateName &&
        watchedPermisosIds.length > 0 &&
        !form.formState.isSubmitting;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[920px] max-h-[90vh] flex flex-col p-0 gap-0">
                <div className="px-6 py-4 border-b">
                    <DialogHeader className="text-left mb-4">
                        <DialogTitle>{isEdit ? "Editar Rol" : "Crear Nuevo Rol"}</DialogTitle>
                        <DialogDescription>
                            {isEdit
                                ? "Actualiza los datos del rol y marca o desmarca sus permisos por módulo"
                                : "Configura los datos del nuevo rol en el Paso 1 y selecciona sus permisos individuales por módulo en el Paso 2"}
                        </DialogDescription>
                    </DialogHeader>
                    <FormStepIndicator
                        steps={ROLE_STEPS}
                        currentStep={currentStep}
                        onStepClick={(targetStep) => {
                            if (targetStep > currentStep) {
                                void nextStep();
                            } else {
                                setCurrentStep(targetStep);
                            }
                        }}
                    />
                </div>

                <Form {...form}>
                    <form
                        onSubmit={(e) => e.preventDefault()}
                        className="flex flex-col flex-1 min-h-0"
                    >
                        <div className="flex-1 overflow-y-auto px-6 py-5">
                            {currentStep === 0 && (
                                <div className="space-y-4">
                                    <div>
                                        <h3 className="font-semibold text-base">
                                            Paso 1 · {ROLE_STEPS[0]}
                                        </h3>
                                        <p className="text-xs text-muted-foreground">
                                            Define el nombre único, la descripción y el estado del rol.
                                        </p>
                                    </div>

                                    <FormField
                                        control={form.control}
                                        name="nombre"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Nombre del Rol *</FormLabel>
                                                <FormControl>
                                                    <Input
                                                        {...field}
                                                        value={field.value ?? ""}
                                                        onChange={(e) => field.onChange(e.target.value.toLocaleUpperCase("es-CO"))}
                                                        className="uppercase"
                                                        disabled={isPrincipalAdminRole}
                                                        placeholder="Ej: COORDINADOR, SUPERVISOR DE RESERVAS..."
                                                    />
                                                </FormControl>
                                                {isDuplicateName && (
                                                    <p className="text-xs font-medium text-destructive">
                                                        Ya existe un rol con este nombre. Ingresa un nombre diferente.
                                                    </p>
                                                )}
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />

                                    <FormField
                                        control={form.control}
                                        name="descripcion"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Descripción</FormLabel>
                                                <FormControl>
                                                    <Input
                                                        {...field}
                                                        value={field.value ?? ""}
                                                        placeholder="Describe las responsabilidades de este rol en ArteTours"
                                                    />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />

                                    <FormField
                                        control={form.control}
                                        name="activo"
                                        render={({ field }) => (
                                            <FormItem className="flex flex-row items-center justify-between rounded-xl border p-3.5">
                                                <div className="space-y-0.5">
                                                    <FormLabel>Estado del Rol</FormLabel>
                                                    <p className="text-xs text-muted-foreground">
                                                        {(field.value ?? true)
                                                            ? "Activo — Los usuarios con este rol pueden ejercer sus permisos"
                                                            : "Inactivo — El rol no otorgará permisos mientras esté desactivado"}
                                                    </p>
                                                </div>
                                                <FormControl>
                                                    <Switch
                                                        disabled={isPrincipalAdminRole}
                                                        checked={field.value ?? true}
                                                        onCheckedChange={(checked) => {
                                                            field.onChange(checked);
                                                        }}
                                                    />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />

                                    {/* Plantilla opcional de referencia */}
                                    <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-2.5">
                                        <div className="space-y-0.5">
                                            <FormLabel className="text-sm font-semibold">
                                                Plantilla inicial de permisos (Opcional)
                                            </FormLabel>
                                            <p className="text-xs text-muted-foreground">
                                                Puedes cargar una plantilla de referencia para agilizar la configuración y luego ajustar cada permiso individualmente en el Paso 2.
                                            </p>
                                        </div>
                                        <Select
                                            value={selectedTemplate}
                                            onValueChange={handleApplyTemplate}
                                            disabled={isPrincipalAdminRole}
                                        >
                                            <SelectTrigger>
                                                <SelectValue placeholder="Selecciona una plantilla opcional..." />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {ROLE_PERMISSION_TEMPLATES.map((tpl) => (
                                                    <SelectItem key={tpl.id} value={tpl.id}>
                                                        {tpl.label} — {tpl.description}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                        <p className="text-xs text-primary font-medium">
                                            Permisos actualmente preseleccionados: {watchedPermisosIds.length} de {ALL_PERMISSIONS.length}
                                        </p>
                                    </div>
                                </div>
                            )}

                            {currentStep === 1 && (
                                <div className="space-y-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <h3 className="font-semibold text-base">
                                                Paso 2 · {ROLE_STEPS[1]} para «{watchedName || "Nuevo Rol"}»
                                            </h3>
                                            <p className="text-xs text-muted-foreground">
                                                Selecciona mediante las casillas de verificación (checkboxes) los permisos individuales de cada módulo.
                                            </p>
                                        </div>
                                    </div>

                                    {permissionError && (
                                        <p
                                            role="alert"
                                            className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs font-medium text-destructive"
                                        >
                                            {permissionError}
                                        </p>
                                    )}

                                    <FormField
                                        control={form.control}
                                        name="permisosIds"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormControl>
                                                    <div className="border rounded-xl bg-muted/10 overflow-hidden">
                                                        <PermissionsTable
                                                            disabled={isPrincipalAdminRole}
                                                            selected={field.value || []}
                                                            onToggle={(permId) => {
                                                                const currentIds = (field.value || []).map(Number);
                                                                const targetId = Number(permId);
                                                                const newIds = currentIds.includes(targetId)
                                                                    ? currentIds.filter((id) => id !== targetId)
                                                                    : [...currentIds, targetId];
                                                                field.onChange(newIds);
                                                                if (newIds.length > 0) setPermissionError("");
                                                            }}
                                                            onToggleGroup={(nextIds) => {
                                                                field.onChange(nextIds);
                                                                if (nextIds.length > 0) setPermissionError("");
                                                            }}
                                                        />
                                                    </div>
                                                </FormControl>
                                                <FormMessage />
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
                                    <Button
                                        key="btn-next-role"
                                        type="button"
                                        disabled={!watchedName.trim() || isDuplicateName}
                                        onClick={nextStep}
                                    >
                                        Siguiente
                                    </Button>
                                ) : (
                                    <Button
                                        key="btn-submit-role"
                                        type="button"
                                        disabled={!canSubmitRole}
                                        onClick={() => handleSubmit()}
                                    >
                                        {form.formState.isSubmitting
                                            ? "Guardando..."
                                            : isEdit
                                              ? "Guardar Cambios"
                                              : "Crear Rol"}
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
