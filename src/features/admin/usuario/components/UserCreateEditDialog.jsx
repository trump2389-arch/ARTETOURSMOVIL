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
import { PhoneInput, NumericInput } from "@/shared/components/PhoneInput";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/shared/components/ui/select";
import { Button } from "@/shared/components/ui/button";
import {
    Form,
    FormField,
    FormItem,
    FormLabel,
    FormControl,
    FormMessage,
} from "@/shared/components/ui/form";
import { FormStepIndicator } from "@/shared/components/ui/form-step-indicator";
import { ESTADO_USUARIO_OPTIONS, TIPO_DOCUMENTO_OPTIONS } from "@/shared/constants/dbEnums";
import { USER_DEPARTMENT_OPTIONS, USER_ROLE_OPTIONS, userServices } from "../userServices";
import { userCreateSchema, userEditSchema } from "../validations/userValidation";

const USER_STEPS = ["Datos personales", "Información laboral"];

export function UserCreateEditDialog({ open, onOpenChange, formData, setFormData, onSubmit, isEdit = false }) {
    const [currentStep, setCurrentStep] = useState(0);
    const schema = isEdit ? userEditSchema : userCreateSchema;
    const form = useForm({
        resolver: zodResolver(schema),
        defaultValues: formData,
        mode: "onSubmit",
    });

    const [roleOptions, setRoleOptions] = useState(USER_ROLE_OPTIONS);
    const [principalAdminPassword, setPrincipalAdminPassword] = useState("");
    const [adminAuthError, setAdminAuthError] = useState("");

    useEffect(() => {
        if (!open) return;
        let cancelled = false;
        userServices.getRoles().then((roles) => {
            if (cancelled || !Array.isArray(roles) || roles.length === 0) return;
            setRoleOptions(roles
                .filter((r) => r.activo !== false)
                .map((r) => ({ value: String(r.id), label: r.nombre })));
        }).catch(() => { });
        return () => { cancelled = true; };
    }, [open]);

    useEffect(() => {
        if (open) {
            form.reset({
                ...formData,
                tipo_documento: formData?.tipo_documento || "CC",
            });
            setCurrentStep(0);
            setPrincipalAdminPassword("");
            setAdminAuthError("");
        }
    }, [open]);

    const watchedRolId = form.watch("rolId");
    const selectedRoleObj = roleOptions.find((opt) => String(opt.value) === String(watchedRolId ?? formData?.rolId ?? ""));
    const isAdminRoleSelected = ["ADMINISTRADOR", "ADMIN"].includes(String(selectedRoleObj?.label || "").trim().toUpperCase());
    const wasOriginallyAdmin = ["ADMINISTRADOR", "ADMIN"].includes(String(formData?.rol || "").trim().toUpperCase());
    const requiresPrincipalAdminAuth = isAdminRoleSelected && (!isEdit || !wasOriginallyAdmin);

    const nextStep = async (e) => {
        e?.preventDefault?.();
        e?.stopPropagation?.();
        const valid = await form.trigger(["tipo_documento", "cedula", "firstName", "lastName", "correo", "password", "telefono"]);
        if (valid) setCurrentStep((s) => Math.min(s + 1, USER_STEPS.length - 1));
    };
    const prevStep = () => setCurrentStep((s) => Math.max(s - 1, 0));
    const isFirstStep = currentStep === 0;
    const isLastStep = currentStep === USER_STEPS.length - 1;

    const handleSubmit = form.handleSubmit(async (data) => {
        setAdminAuthError("");
        if (requiresPrincipalAdminAuth && !principalAdminPassword.trim()) {
            setAdminAuthError("Debes ingresar la contraseña del Administrador Principal para autorizar la creación o asignación del rol Administrador.");
            return;
        }
        const payload = {
            tipo_documento: data.tipo_documento,
            cedula: data.cedula,
            nombre: data.firstName,
            apellido: data.lastName,
            correo: data.correo,
            ...(data.password ? { password: data.password } : {}),
            telefono: data.telefono,
            estado: data.estado,
            cargo: data.cargo,
            departamento: data.departamento,
            rol_ids: data.rolId != null ? [Number(data.rolId)] : [],
            rolId: data.rolId,
            ...(requiresPrincipalAdminAuth ? { principalAdminPassword: principalAdminPassword.trim() } : {}),
        };
        await onSubmit(payload);
    });

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[680px] max-h-[90vh] flex flex-col p-0 gap-0">
                <div className="px-6 py-4 border-b">
                    <DialogHeader className="text-left mb-4">
                        <DialogTitle>{isEdit ? "Editar Usuario" : "Crear Nuevo Usuario"}</DialogTitle>
                        <DialogDescription>
                            {isEdit
                                ? "Actualiza la información del usuario paso a paso"
                                : "Ingresa los datos del nuevo usuario en 2 pasos"}
                        </DialogDescription>
                    </DialogHeader>
                    <FormStepIndicator steps={USER_STEPS} currentStep={currentStep} onStepClick={setCurrentStep} />
                </div>

                <Form {...form}>
                    <form
                        onSubmit={(e) => e.preventDefault()}
                        className="flex flex-col flex-1 min-h-0"
                    >
                        <div key={currentStep} className="flex-1 overflow-y-auto px-6 py-5">
                            {currentStep === 0 && (
                                <section className="space-y-4">
                                    <div>
                                        <h3 className="font-semibold text-base">Paso 1 · {USER_STEPS[0]}</h3>
                                        <p className="text-xs text-muted-foreground">Información de identificación y contacto del usuario.</p>
                                    </div>
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <FormField
                                            control={form.control}
                                            name="tipo_documento"
                                            render={({ field }) => (
                                                <FormItem>
                                                    <FormLabel>Tipo de Documento *</FormLabel>
                                                    <Select
                                                        onValueChange={(value) => {
                                                            field.onChange(value);
                                                            setFormData((prev) => ({ ...prev, tipo_documento: value }));
                                                        }}
                                                        value={TIPO_DOCUMENTO_OPTIONS.some((opt) => opt.value === field.value) ? field.value : undefined}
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
                                            name="cedula"
                                            render={({ field }) => (
                                                <FormItem>
                                                    <FormLabel>Número de Documento *</FormLabel>
                                                    <FormControl>
                                                        <NumericInput
                                                            name={field.name}
                                                            value={field.value}
                                                            onBlur={field.onBlur}
                                                            alphanumeric={form.watch("tipo_documento") === "PASAPORTE"}
                                                            maxLength={20}
                                                            placeholder="1234567890"
                                                            onChange={(digits) => {
                                                                field.onChange(digits);
                                                                setFormData((prev) => ({ ...prev, cedula: digits }));
                                                            }}
                                                        />
                                                    </FormControl>
                                                    <FormMessage />
                                                </FormItem>
                                            )}
                                        />
                                        <FormField
                                            control={form.control}
                                            name="firstName"
                                            render={({ field }) => (
                                                <FormItem>
                                                    <FormLabel>Nombre *</FormLabel>
                                                    <FormControl>
                                                        <Input
                                                            {...field}
                                                            placeholder="Juan"
                                                            onChange={(e) => {
                                                                field.onChange(e);
                                                                setFormData((prev) => ({ ...prev, firstName: e.target.value }));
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
                                                                setFormData((prev) => ({ ...prev, lastName: e.target.value }));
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
                                                            placeholder="juan@ejemplo.com"
                                                            onChange={(e) => {
                                                                field.onChange(e);
                                                                setFormData((prev) => ({ ...prev, correo: e.target.value }));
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
                                                <FormItem>
                                                    <FormLabel>{isEdit ? "Nueva Contraseña (opcional)" : "Contraseña *"}</FormLabel>
                                                    <FormControl>
                                                        <Input
                                                            type="password"
                                                            autoComplete="new-password"
                                                            {...field}
                                                            value={field.value ?? ""}
                                                            placeholder={isEdit ? "Sin cambios..." : "Mínimo 8 caracteres"}
                                                            onChange={(e) => {
                                                                field.onChange(e);
                                                                setFormData((prev) => ({ ...prev, password: e.target.value }));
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
                                                <FormItem className="sm:col-span-2">
                                                    <FormLabel>Teléfono</FormLabel>
                                                    <FormControl>
                                                        <PhoneInput
                                                            name={field.name}
                                                            value={field.value}
                                                            onBlur={field.onBlur}
                                                            onChange={(next) => {
                                                                field.onChange(next);
                                                                setFormData((prev) => ({ ...prev, telefono: next }));
                                                            }}
                                                        />
                                                    </FormControl>
                                                    <FormMessage />
                                                </FormItem>
                                            )}
                                        />
                                    </div>
                                </section>
                            )}

                            {currentStep === 1 && (
                                <section className="space-y-4">
                                    <div>
                                        <h3 className="font-semibold text-base">Paso 2 · {USER_STEPS[1]}</h3>
                                        <p className="text-xs text-muted-foreground">Asigna el rol, estado y área de trabajo.</p>
                                    </div>
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <FormField
                                            control={form.control}
                                            name="rolId"
                                            render={({ field }) => (
                                                <FormItem>
                                                    <FormLabel>Rol *</FormLabel>
                                                    <Select
                                                        onValueChange={(value) => {
                                                            field.onChange(value);
                                                            setFormData((prev) => ({ ...prev, rolId: value }));
                                                        }}
                                                        value={field.value != null && field.value !== "" ? String(field.value) : undefined}
                                                    >
                                                        <FormControl>
                                                            <SelectTrigger>
                                                                <SelectValue placeholder="Seleccionar rol" />
                                                            </SelectTrigger>
                                                        </FormControl>
                                                        <SelectContent>
                                                            {roleOptions.map((opt) => (
                                                                <SelectItem key={opt.value} value={String(opt.value)}>
                                                                    {opt.label}
                                                                </SelectItem>
                                                            ))}
                                                        </SelectContent>
                                                    </Select>
                                                    <p className="text-xs text-muted-foreground">
                                                        Cada usuario puede tener únicamente un rol asignado.
                                                    </p>
                                                    <FormMessage />
                                                </FormItem>
                                            )}
                                        />
                                        <FormField
                                            control={form.control}
                                            name="cargo"
                                            render={({ field }) => (
                                                <FormItem>
                                                    <FormLabel>Cargo (opcional)</FormLabel>
                                                    <FormControl>
                                                        <Input
                                                            {...field}
                                                            placeholder="Ej: Gerente de Operaciones"
                                                            value={field.value ?? ""}
                                                            onChange={(e) => {
                                                                field.onChange(e);
                                                                setFormData((prev) => ({ ...prev, cargo: e.target.value }));
                                                            }}
                                                        />
                                                    </FormControl>
                                                    <FormMessage />
                                                </FormItem>
                                            )}
                                        />
                                        <FormField
                                            control={form.control}
                                            name="departamento"
                                            render={({ field }) => (
                                                <FormItem>
                                                    <FormLabel>Área de trabajo *</FormLabel>
                                                    <Select
                                                        onValueChange={(value) => {
                                                            field.onChange(value);
                                                            setFormData((prev) => ({ ...prev, departamento: value }));
                                                        }}
                                                        value={field.value || undefined}
                                                    >
                                                        <FormControl>
                                                            <SelectTrigger>
                                                                <SelectValue placeholder="Seleccionar área de trabajo" />
                                                            </SelectTrigger>
                                                        </FormControl>
                                                        <SelectContent>
                                                            {USER_DEPARTMENT_OPTIONS.map((department) => (
                                                                <SelectItem key={department.value} value={department.value}>
                                                                    {department.label}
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
                                            name="estado"
                                            render={({ field }) => (
                                                <FormItem>
                                                    <FormLabel>Estado *</FormLabel>
                                                    <Select
                                                        onValueChange={(value) => {
                                                            field.onChange(value);
                                                            setFormData((prev) => ({ ...prev, estado: value }));
                                                        }}
                                                        value={field.value}
                                                    >
                                                        <FormControl>
                                                            <SelectTrigger>
                                                                <SelectValue placeholder="Seleccionar estado" />
                                                            </SelectTrigger>
                                                        </FormControl>
                                                        <SelectContent>
                                                            {ESTADO_USUARIO_OPTIONS.map((opt) => (
                                                                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                                                            ))}
                                                        </SelectContent>
                                                    </Select>
                                                    <FormMessage />
                                                </FormItem>
                                            )}
                                        />
                                    </div>

                                    {requiresPrincipalAdminAuth && (
                                        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-2.5 mt-4">
                                            <div className="space-y-1">
                                                <p className="text-sm font-semibold text-foreground">
                                                    Autorización Reforzada del Administrador Principal *
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    Estás asignando privilegios de <strong>Administrador</strong>. Por seguridad corporativa, ingresa la contraseña actual del Administrador Principal para autorizar esta operación (quedará registrada en auditoría).
                                                </p>
                                            </div>
                                            <Input
                                                type="password"
                                                autoComplete="current-password"
                                                value={principalAdminPassword}
                                                onChange={(e) => {
                                                    setPrincipalAdminPassword(e.target.value);
                                                    setAdminAuthError("");
                                                }}
                                                placeholder="Contraseña del Administrador Principal..."
                                            />
                                            {adminAuthError && (
                                                <p className="text-xs font-medium text-destructive">{adminAuthError}</p>
                                            )}
                                        </div>
                                    )}
                                </section>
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
                                    <Button key="btn-next-user" type="button" onClick={nextStep}>
                                        Siguiente
                                    </Button>
                                ) : (
                                    <Button
                                        key="btn-submit-user"
                                        type="button"
                                        disabled={form.formState.isSubmitting}
                                        onClick={() => handleSubmit()}
                                    >
                                        {form.formState.isSubmitting ? "Procesando..." : isEdit ? "Guardar Cambios" : "Crear Usuario"}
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
