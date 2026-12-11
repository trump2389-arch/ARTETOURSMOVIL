import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Textarea } from "@/shared/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/shared/components/ui/form";
import { FormStepIndicator } from "@/shared/components/ui/form-step-indicator";
import { TIPO_DOCUMENTO_OPTIONS, GENERO_OPTIONS, ESTADO_USUARIO_OPTIONS, NATIONALITY_OPTIONS } from "@/shared/constants/dbEnums";
import { PhoneInput, NumericInput } from "@/shared/components/PhoneInput";
import { BirthDateSelect } from "@/shared/components/BirthDateSelect";
import { COUNTRY_OPTIONS, getCitiesForCountry } from "@/shared/constants/locationOptions";
import { emptyClientForm } from "../clientServices";
import { clientCreateSchema, clientEditSchema } from "../validations/clientValidation";

const CLIENT_STEPS = [
  "Identificación y cuenta",
  "Datos personales y residencia",
  "Contacto de emergencia",
  "Preferencias y estado",
];

const PARENTESCO_OPTIONS = [
  "Madre",
  "Padre",
  "Esposo(a) / Pareja",
  "Hermano(a)",
  "Hijo(a)",
  "Abuelo(a)",
  "Tío(a)",
  "Primo(a)",
  "Amigo(a)",
  "Compañero(a) de viaje",
  "Otro",
];

function SectionTitle({ title, subtitle, icon }) {
  return (
    <div className="space-y-1 pt-2">
      <div className="flex items-center gap-2">
        {icon && <span className="text-primary">{icon}</span>}
        <h4 className="font-semibold text-base text-foreground">{title}</h4>
      </div>
      {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
    </div>
  );
}

export function ClientCreateEditDialog({ open, onOpenChange, formData, setFormData, onSubmit, isEdit = false }) {
  const [currentStep, setCurrentStep] = useState(0);
  const schema = isEdit ? clientEditSchema : clientCreateSchema;
  const form = useForm({
    defaultValues: { ...emptyClientForm, ...formData },
    resolver: zodResolver(schema),
  });

  useEffect(() => {
    if (open) {
      form.reset({ ...emptyClientForm, ...formData, password: "" });
      setCurrentStep(0);
    }
    // Solo reiniciar el formulario al abrir el modal
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const STEP_REQUIRED_FIELDS = [
    ["tipo_documento", "numero_documento", "firstName", "lastName", "correo", "telefono", "password"],
    ["fecha_nacimiento", "genero", "nacionalidad", "pais_residencia", "ciudad_residencia", "direccion"],
    ["contacto_emergencia_nombre", "contacto_emergencia_telefono", "contacto_emergencia_parentesco"],
    ["preferencias", "observaciones", "estado"],
  ];

  const handleInvalidSubmit = (errors) => {
    const errorKeys = Object.keys(errors || {});
    if (errorKeys.length === 0) return;
    const stepIndex = STEP_REQUIRED_FIELDS.findIndex((fields) =>
      fields.some((fieldName) => errorKeys.includes(fieldName))
    );
    if (stepIndex >= 0 && stepIndex !== currentStep) {
      setCurrentStep(stepIndex);
    }
    toast.error("Revisa los campos marcados en rojo antes de guardar.");
  };

  const nextStep = async (e) => {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    const valid = await form.trigger(STEP_REQUIRED_FIELDS[currentStep]);
    if (valid) setCurrentStep((s) => Math.min(s + 1, CLIENT_STEPS.length - 1));
  };
  const prevStep = () => setCurrentStep((s) => Math.max(s - 1, 0));
  const isFirstStep = currentStep === 0;
  const isLastStep = currentStep === CLIENT_STEPS.length - 1;

  const handleSubmit = async (datosLimpios) => {
    const payload = {
      usuario: {
        nombre: datosLimpios.firstName?.trim(),
        apellido: datosLimpios.lastName?.trim(),
        correo: datosLimpios.correo,
        ...(datosLimpios.password ? { password: datosLimpios.password } : {}),
        telefono: datosLimpios.telefono,
        estado: datosLimpios.estado,
      },
      turista: {
        tipo_documento: datosLimpios.tipo_documento,
        numero_documento: datosLimpios.numero_documento,
        fecha_nacimiento: datosLimpios.fecha_nacimiento || null,
        genero: datosLimpios.genero || null,
        nacionalidad: datosLimpios.nacionalidad || null,
        pais_residencia: datosLimpios.pais_residencia || null,
        ciudad_residencia: datosLimpios.ciudad_residencia || null,
        direccion: datosLimpios.direccion || null,
        contacto_emergencia_nombre: datosLimpios.contacto_emergencia_nombre || null,
        contacto_emergencia_telefono: datosLimpios.contacto_emergencia_telefono || null,
        contacto_emergencia_parentesco: datosLimpios.contacto_emergencia_parentesco || null,
        preferencias: datosLimpios.preferencias || null,
        observaciones: datosLimpios.observaciones || null,
      },
    };
    await onSubmit(payload);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[780px] max-h-[90vh] flex flex-col p-0 gap-0">
        <div className="px-6 py-4 border-b">
          <DialogHeader className="text-left mb-4">
            <DialogTitle>{isEdit ? "Editar Cliente" : "Crear Nuevo Cliente"}</DialogTitle>
            <DialogDescription>
              {isEdit
                ? "Actualiza la información del cliente paso a paso"
                : "Ingresa los datos del nuevo cliente en 4 pasos"}
            </DialogDescription>
          </DialogHeader>
          <FormStepIndicator steps={CLIENT_STEPS} currentStep={currentStep} onStepClick={setCurrentStep} />
        </div>
        <Form {...form}>
          <form onSubmit={(e) => e.preventDefault()} className="flex flex-col flex-1 min-h-0">
            <div key={currentStep} className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {currentStep === 0 && (
                <>
                  <SectionTitle title="Paso 1 · Identificación y Cuenta" subtitle="Documento de identidad y datos principales de contacto" />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pl-1">
              <FormField
                control={form.control}
                name="tipo_documento"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tipo de documento *</FormLabel>
                    <Select
                      onValueChange={(value) => {
                        field.onChange(value);
                        setFormData?.((previous) => ({ ...previous, tipo_documento: value }));
                        void form.trigger("tipo_documento");
                      }}
                      value={field.value || undefined}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Seleccione tipo de doc." />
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
                    <FormLabel>Número de documento *</FormLabel>
                    <FormControl>
                      <NumericInput
                        name={field.name}
                        onBlur={field.onBlur}
                        value={field.value}
                        onChange={field.onChange}
                        alphanumeric={form.watch("tipo_documento") === "PASAPORTE"}
                        maxLength={20}
                        placeholder="1020304050"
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
                    <FormLabel>Nombre (s) *</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Juan José" />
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
                    <FormLabel>Apellidos *</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Pérez Rodríguez" />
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
                    <FormLabel>Correo electrónico *</FormLabel>
                    <FormControl>
                      <Input
                        type="text"
                        inputMode="email"
                        autoComplete="email"
                        {...field}
                        placeholder="juan@email.com"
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
                      <PhoneInput value={field.value} onChange={field.onChange} onBlur={field.onBlur} name={field.name} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>{isEdit ? "Nueva Contraseña de Acceso (opcional)" : "Contraseña de Acceso del Cliente *"}</FormLabel>
                    <FormControl>
                      <Input
                        type="password"
                        autoComplete="new-password"
                        {...field}
                        value={field.value ?? ""}
                        placeholder={isEdit ? "Dejar en blanco para mantener la contraseña actual..." : "Mínimo 8 caracteres para iniciar sesión como Turista..."}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
                </>
              )}

              {currentStep === 1 && (
                <>
                  <SectionTitle title="Paso 2 · Datos Personales y Residencia" subtitle="Fecha de nacimiento (+18), nacionalidad y ubicación" />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pl-1">
              <FormField
                control={form.control}
                name="fecha_nacimiento"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Fecha de nacimiento *</FormLabel>
                    <FormControl>
                      <BirthDateSelect value={field.value ?? ""} onChange={field.onChange} />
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
                    <Select onValueChange={field.onChange} defaultValue={field.value} value={field.value || undefined}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Seleccione (opcional)" />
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
                      onValueChange={(value) => field.onChange(value === "__empty__" ? "" : value)}
                      defaultValue={field.value || "__empty__"}
                      value={field.value || "__empty__"}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Seleccione una nacionalidad" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="__empty__">Sin seleccionar</SelectItem>
                        {NATIONALITY_OPTIONS.map((opt) => (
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
                name="pais_residencia"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>País de residencia</FormLabel>
                    <Select
                      value={COUNTRY_OPTIONS.some((opt) => opt.value === field.value) ? field.value : (field.value || undefined)}
                      onValueChange={(value) => {
                        const nextValue = value === "__empty__" ? "" : value;
                        field.onChange(nextValue);
                        form.setValue("ciudad_residencia", "");
                        setFormData?.((prev) => ({ ...prev, pais_residencia: nextValue, ciudad_residencia: "" }));
                      }}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Seleccione un país" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="__empty__">Sin seleccionar</SelectItem>
                        {COUNTRY_OPTIONS.map((opt) => (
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
                name="ciudad_residencia"
                render={({ field }) => {
                  const selectedCountry = form.watch("pais_residencia");
                  const cityOptions = getCitiesForCountry(selectedCountry, field.value);
                  return (
                    <FormItem>
                      <FormLabel>Ciudad de residencia</FormLabel>
                      <Select
                        value={field.value || undefined}
                        onValueChange={(value) => {
                          const nextValue = value === "__empty__" ? "" : value;
                          field.onChange(nextValue);
                          setFormData?.((prev) => ({ ...prev, ciudad_residencia: nextValue }));
                        }}
                        disabled={!selectedCountry}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder={selectedCountry ? "Seleccione una ciudad" : "Seleccione primero un país"} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="__empty__">Sin seleccionar</SelectItem>
                          {cityOptions.map((city) => (
                            <SelectItem key={city} value={city}>
                              {city}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  );
                }}
              />
              <FormField
                control={form.control}
                name="direccion"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Dirección</FormLabel>
                    <FormControl>
                      <Input {...field} value={field.value ?? ""} placeholder="Calle 10 # 20-30, El Poblado" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
                </>
              )}

              {currentStep === 2 && (
                <>
                  <SectionTitle title="Paso 3 · Contacto de Emergencia" subtitle="Persona a contactar en caso de novedad durante un tour" />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pl-1">
              <FormField
                control={form.control}
                name="contacto_emergencia_nombre"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Nombre completo</FormLabel>
                    <FormControl>
                      <Input {...field} value={field.value ?? ""} placeholder="María Pérez" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="contacto_emergencia_telefono"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Teléfono</FormLabel>
                    <FormControl>
                      <PhoneInput value={field.value} onChange={field.onChange} onBlur={field.onBlur} name={field.name} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="contacto_emergencia_parentesco"
                render={({ field }) => {
                  const currentVal = String(field.value ?? "").trim();
                  const options =
                    currentVal && !PARENTESCO_OPTIONS.includes(currentVal)
                      ? [currentVal, ...PARENTESCO_OPTIONS]
                      : PARENTESCO_OPTIONS;
                  return (
                    <FormItem>
                      <FormLabel>Parentesco</FormLabel>
                      <Select
                        value={currentVal || "__empty__"}
                        onValueChange={(value) => {
                          const nextVal = value === "__empty__" ? "" : value;
                          field.onChange(nextVal);
                          setFormData?.((prev) => ({ ...prev, contacto_emergencia_parentesco: nextVal }));
                        }}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Seleccione parentesco" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="__empty__">Sin seleccionar</SelectItem>
                          {options.map((item) => (
                            <SelectItem key={item} value={item}>
                              {item}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  );
                }}
              />
            </div>
                </>
              )}

              {currentStep === 3 && (
                <>
                  <SectionTitle title="Paso 4 · Preferencias, Observaciones y Estado" subtitle="Notas internas y estado de la cuenta del cliente" />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pl-1">
              <FormField
                control={form.control}
                name="preferencias"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Preferencias del cliente</FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        value={field.value ?? ""}
                        placeholder="Ej: Prefiere horarios matutinos, alergias, necesidades especiales..."
                        rows={3}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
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
                        placeholder="Notas para el equipo interno..."
                        rows={3}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="sm:col-span-2">
                <FormField
                  control={form.control}
                  name="estado"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Estado de la cuenta</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value} value={field.value || undefined}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Seleccione un estado" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {ESTADO_USUARIO_OPTIONS.map((opt) => (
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

            {isEdit && (
              <>
                <SectionTitle title="Resumen de Reservas (solo lectura)" subtitle="Datos calculados automáticamente" />
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pl-1">
                  <div className="space-y-1">
                    <FormLabel className="text-xs text-muted-foreground">Reservas realizadas</FormLabel>
                    <Badge variant="outline" className="h-9 w-full justify-center inline-flex">
                      {Number(form.watch("cantidad_reservas") ?? 0)} reservas
                    </Badge>
                  </div>
                  <div className="space-y-1">
                    <FormLabel className="text-xs text-muted-foreground">Gasto total</FormLabel>
                    <Badge variant="outline" className="h-9 w-full justify-center inline-flex font-semibold">
                      ${Number(form.watch("gasto_total") ?? 0).toLocaleString("es-CO")} COP
                    </Badge>
                  </div>
                  <div className="space-y-1">
                    <FormLabel className="text-xs text-muted-foreground">Fecha de registro</FormLabel>
                    <Badge variant="outline" className="h-9 w-full justify-center inline-flex">
                      {form.watch("fecha_registro") || new Date().toISOString().split("T")[0]}
                    </Badge>
                  </div>
                  <div className="space-y-1">
                    <FormLabel className="text-xs text-muted-foreground">Última reserva</FormLabel>
                    <Badge variant="outline" className="h-9 w-full justify-center inline-flex">
                      {form.watch("ultima_reserva") || "—"}
                    </Badge>
                  </div>
                </div>
              </>
            )}
                </>
              )}
            </div>

            <DialogFooter className="px-6 py-4 border-t bg-background justify-between">
              <Button variant="outline" type="button" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <div className="flex items-center gap-2">
                {!isFirstStep && (
                  <Button type="button" variant="outline" onClick={prevStep}>
                    Anterior
                  </Button>
                )}
                {!isLastStep ? (
                  <Button key="btn-next-client" type="button" onClick={nextStep}>
                    Siguiente
                  </Button>
                ) : (
                  <Button
                    key="btn-submit-client"
                    type="button"
                    disabled={form.formState.isSubmitting}
                    onClick={() => form.handleSubmit(handleSubmit, handleInvalidSubmit)()}
                  >
                    {form.formState.isSubmitting ? "Guardando..." : isEdit ? "Guardar Cambios" : "Crear Cliente"}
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
