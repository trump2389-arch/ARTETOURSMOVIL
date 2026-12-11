import React, { useEffect, useState } from "react";
import { PasswordInput } from "../components/PasswordInput";
import { SubmitButton } from "../components/SubmitButton";
import {
  Check,
  X,
  Building2,
  UserCheck,
  Compass,
  ShieldAlert,
  CheckCircle2,
  Lock,
} from "lucide-react";
import { useLoading } from "../hooks/useAuthForm";
import { authServices } from "../authServices";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/shared/components/ui/card";
import { Button } from "@/shared/components/ui/button";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { registerSchema } from "../validations/authValidation";
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from "@/shared/components/ui/form";
import { Input } from "@/shared/components/ui/input";
import { NumericInput } from "@/shared/components/PhoneInput";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import {
  TIPO_DOCUMENTO_OPTIONS,
  GENERO_OPTIONS,
  NATIONALITY_OPTIONS,
} from "@/shared/constants/dbEnums";

const ACCOUNT_TYPES = [
  {
    key: "TURISTA",
    title: "A. Turista / Cliente",
    description:
      "Regístrate para explorar tours en Medellín, reservar salidas grupales, gestionar tus acompañantes y consultar tus pagos.",
    badge: "Activación inmediata",
    icon: UserCheck,
    accent: "amber",
  },
  {
    key: "GUIA",
    title: "B. Guía Turístico",
    description:
      "Envía tu solicitud para formar parte del equipo operativo de guías. Tu cuenta quedará pendiente hasta ser aprobada por un Administrador.",
    badge: "Requiere aprobación administrativa",
    icon: Compass,
    accent: "emerald",
  },
  {
    key: "ADMINISTRADOR",
    title: "C. Administrador",
    description:
      "Cuenta corporativa para la gestión integral de usuarios, roles, catálogo de tours, finanzas y auditoría del sistema.",
    badge: "Registro público restringido",
    icon: ShieldAlert,
    accent: "primary",
  },
];

const DAY_OPTIONS = Array.from({ length: 31 }, (_, index) => ({
  value: String(index + 1).padStart(2, "0"),
  label: String(index + 1).padStart(2, "0"),
}));

const MONTH_OPTIONS = [
  { value: "01", label: "Enero" },
  { value: "02", label: "Febrero" },
  { value: "03", label: "Marzo" },
  { value: "04", label: "Abril" },
  { value: "05", label: "Mayo" },
  { value: "06", label: "Junio" },
  { value: "07", label: "Julio" },
  { value: "08", label: "Agosto" },
  { value: "09", label: "Septiembre" },
  { value: "10", label: "Octubre" },
  { value: "11", label: "Noviembre" },
  { value: "12", label: "Diciembre" },
];

const YEAR_OPTIONS = Array.from({ length: 83 }, (_, index) => {
  const year = new Date().getFullYear() - 18 - index;
  return { value: String(year), label: String(year) };
});

function PasswordHint({ ok, children }) {
  return (
    <div className="flex items-center gap-2 text-xs">
      {ok ? (
        <Check className="h-3 w-3 text-success" />
      ) : (
        <X className="h-3 w-3 text-destructive" />
      )}
      <span className={ok ? "text-success" : "text-destructive"}>
        {children}
      </span>
    </div>
  );
}

export function RegisterPage() {
  const [accountType, setAccountType] = useState("TURISTA");
  const [especialidadGuia, setEspecialidadGuia] = useState("");
  const [experienciaGuia, setExperienciaGuia] = useState("1");
  const [biografiaGuia, setBiografiaGuia] = useState("");
  const [pendingGuideSuccess, setPendingGuideSuccess] = useState("");

  const form = useForm({
    resolver: zodResolver(registerSchema),
    mode: "onChange",
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      tipoDocumento: "",
      numeroDocumento: "",
      nacionalidad: "",
      fechaNacimiento: "",
      genero: "",
      password: "",
      confirmPassword: "",
    },
  });

  const { loading, runWithLoading } = useLoading();
  const [nacimiento, setNacimiento] = useState({ dia: "", mes: "", anio: "" });
  const [registerError, setRegisterError] = useState("");

  useEffect(() => {
    const { dia, mes, anio } = nacimiento;
    const nuevaFecha = dia && mes && anio ? `${anio}-${mes}-${dia}` : "";
    form.setValue("fechaNacimiento", nuevaFecha, {
      shouldValidate: true,
      shouldDirty: true,
      shouldTouch: true,
    });
  }, [nacimiento, form]);

  const passwordValue = form.watch("password");
  const confirmPasswordValue = form.watch("confirmPassword");
  const passwordStrong = authServices.validatePasswordStrength(passwordValue);
  const passwordsMatch = authServices.validatePasswordsMatch(
    passwordValue,
    confirmPasswordValue
  );

  const handleRegister = (data) => {
    setRegisterError("");
    setPendingGuideSuccess("");

    if (accountType === "ADMINISTRADOR") {
      setRegisterError(
        "Por políticas de seguridad, las cuentas de Administrador no pueden registrarse desde el formulario público."
      );
      return;
    }

    const payload = {
      usuario: {
        nombre: data.firstName,
        apellido: data.lastName,
        correo: data.email.trim().toLowerCase(),
        telefono: data.phone,
        password: data.password,
        rol: accountType === "GUIA" ? "GUIA" : "TURISTA",
      },
      turista: {
        tipo_documento: data.tipoDocumento,
        numero_documento: data.numeroDocumento,
        nacionalidad: data.nacionalidad,
        fecha_nacimiento: data.fechaNacimiento,
        genero: data.genero,
      },
      ...(accountType === "GUIA"
        ? {
            guia: {
              tipo_documento: data.tipoDocumento,
              numero_documento: data.numeroDocumento,
              nacionalidad: data.nacionalidad,
              fecha_nacimiento: data.fechaNacimiento,
              genero: data.genero,
              especialidad: especialidadGuia.trim() || "Guía cultural y urbano",
              experiencia_anios: Number(experienciaGuia) || 0,
              biografia: biografiaGuia.trim() || null,
            },
          }
        : {}),
    };

    void runWithLoading(async () => {
      try {
        const result = await authServices.register(payload);
        if (accountType === "GUIA" || result?.pendingApproval) {
          setPendingGuideSuccess(
            result?.message ||
              "Tu solicitud de registro como Guía Turístico fue enviada en estado PENDIENTE. Un Administrador revisará y aprobará tu perfil antes de habilitar tu acceso operativo."
          );
          return;
        }
        window.location.href = "/login";
      } catch (error) {
        setRegisterError(
          error instanceof Error ? error.message : "No fue posible crear la cuenta."
        );
      }
    });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-background to-secondary/5 p-4">
      <Card className="w-full max-w-3xl shadow-xl">
        <CardHeader className="space-y-3 text-center pb-4">
          <div className="mx-auto w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center">
            <Building2 className="h-7 w-7 text-primary" />
          </div>
          <div>
            <CardTitle className="text-2xl">Crear Cuenta en Arte Tours</CardTitle>
            <CardDescription className="text-sm mt-1">
              Selecciona el tipo de cuenta que deseas registrar en la plataforma
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="space-y-6 px-8 pb-4">
          {/* Sección Inicial: ¿Qué tipo de cuenta deseas crear? */}
          <div className="space-y-3">
            <h3 className="text-base font-semibold">
              ¿Qué tipo de cuenta deseas crear?
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {ACCOUNT_TYPES.map((option) => {
                const Icon = option.icon;
                const isSelected = accountType === option.key;
                return (
                  <button
                    key={option.key}
                    type="button"
                    onClick={() => {
                      setAccountType(option.key);
                      setRegisterError("");
                      setPendingGuideSuccess("");
                    }}
                    className={`text-left rounded-xl border p-4 transition-all flex flex-col justify-between gap-3 ${
                      isSelected
                        ? "border-primary bg-primary/10 ring-2 ring-primary/30 shadow-sm"
                        : "border-border hover:border-primary/40 hover:bg-muted/30"
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div
                          className={`h-9 w-9 rounded-lg flex items-center justify-center ${
                            isSelected
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-background border border-border text-muted-foreground">
                          {option.badge}
                        </span>
                      </div>
                      <p className="font-semibold text-sm text-foreground">
                        {option.title}
                      </p>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {option.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {pendingGuideSuccess && (
            <div
              role="status"
              className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-5 space-y-3"
            >
              <div className="flex items-start gap-3">
                <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h4 className="font-semibold text-sm text-emerald-900 dark:text-emerald-200">
                    Solicitud de Guía Turístico enviada (Estado: PENDIENTE)
                  </h4>
                  <p className="text-xs text-emerald-800 dark:text-emerald-300 leading-relaxed">
                    {pendingGuideSuccess}
                  </p>
                </div>
              </div>
              <div className="flex justify-end">
                <Button asChild size="sm" variant="outline">
                  <a href="/login">Ir a Iniciar Sesión</a>
                </Button>
              </div>
            </div>
          )}

          {accountType === "ADMINISTRADOR" ? (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-6 space-y-3">
              <div className="flex items-start gap-3">
                <Lock className="h-6 w-6 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-2">
                  <h4 className="font-semibold text-base text-foreground">
                    Creación Restringida de Cuentas de Administrador
                  </h4>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    Por seguridad del sistema, <strong>ningún usuario puede registrarse públicamente como Administrador</strong>.
                  </p>
                  <ul className="list-disc pl-5 text-xs text-muted-foreground space-y-1">
                    <li>
                      Los nuevos administradores solo pueden ser creados desde el módulo interno{" "}
                      <strong>Gestión de Usuarios</strong> por un administrador autenticado.
                    </li>
                    <li>
                      El sistema exige la <strong>contraseña de autorización del Administrador Principal</strong> y registra la operación en la tabla de auditoría.
                    </li>
                  </ul>
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setAccountType("TURISTA")}
                >
                  Registrarme como Turista
                </Button>
                <Button asChild size="sm">
                  <a href="/login">Ir al Inicio de Sesión</a>
                </Button>
              </div>
            </div>
          ) : (
            !pendingGuideSuccess && (
              <Form {...form}>
                <form
                  onSubmit={form.handleSubmit(handleRegister)}
                  className="space-y-4"
                >
                  {registerError && (
                    <p
                      role="alert"
                      className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
                    >
                      {registerError}
                    </p>
                  )}

                  {accountType === "GUIA" && (
                    <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-900 dark:text-emerald-200">
                      <strong>Nota sobre cuentas de Guía Turístico:</strong> Al registrarte desde este formulario público, tu solicitud quedará con estado{" "}
                      <strong>PENDIENTE</strong> hasta que el Administrador la apruebe en el módulo de Guías. (Un Administrador también puede crearte directamente desde el panel administrativo con acceso inmediato).
                    </div>
                  )}

                  <section className="space-y-4">
                    <h3 className="text-base font-semibold">
                      Datos personales ({accountType === "GUIA" ? "Solicitud Guía Turístico" : "Cuenta Turista / Cliente"})
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="tipoDocumento"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Tipo de documento</FormLabel>
                            <Select
                              onValueChange={field.onChange}
                              defaultValue={field.value}
                            >
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Seleccione tipo de documento" />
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
                        name="numeroDocumento"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Número de documento</FormLabel>
                            <FormControl>
                              <NumericInput
                                placeholder="123456789"
                                name={field.name}
                                onBlur={field.onBlur}
                                value={field.value}
                                onChange={field.onChange}
                                alphanumeric={
                                  form.watch("tipoDocumento") === "PASAPORTE"
                                }
                                maxLength={20}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="firstName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Nombre</FormLabel>
                            <FormControl>
                              <Input placeholder="Juan" {...field} />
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
                            <FormLabel>Apellido</FormLabel>
                            <FormControl>
                              <Input placeholder="Pérez" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <FormItem>
                        <FormLabel>Fecha de nacimiento</FormLabel>
                        <div className="grid grid-cols-3 gap-2">
                          <Select
                            value={nacimiento.dia}
                            onValueChange={(value) =>
                              setNacimiento((prev) => ({ ...prev, dia: value }))
                            }
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Día" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {DAY_OPTIONS.map((opt) => (
                                <SelectItem key={opt.value} value={opt.value}>
                                  {opt.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>

                          <Select
                            value={nacimiento.mes}
                            onValueChange={(value) =>
                              setNacimiento((prev) => ({ ...prev, mes: value }))
                            }
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Mes" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {MONTH_OPTIONS.map((opt) => (
                                <SelectItem key={opt.value} value={opt.value}>
                                  {opt.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>

                          <Select
                            value={nacimiento.anio}
                            onValueChange={(value) =>
                              setNacimiento((prev) => ({
                                ...prev,
                                anio: value,
                              }))
                            }
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Año" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {YEAR_OPTIONS.map((opt) => (
                                <SelectItem key={opt.value} value={opt.value}>
                                  {opt.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        {form.formState.errors.fechaNacimiento && (
                          <p className="text-sm font-medium text-destructive">
                            {form.formState.errors.fechaNacimiento.message}
                          </p>
                        )}
                      </FormItem>

                      <FormField
                        control={form.control}
                        name="genero"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Género</FormLabel>
                            <Select
                              onValueChange={field.onChange}
                              defaultValue={field.value}
                            >
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Seleccione género" />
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
                    </div>

                    <FormField
                      control={form.control}
                      name="nacionalidad"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Nacionalidad (opcional)</FormLabel>
                          <Select
                            onValueChange={(value) =>
                              field.onChange(value === "__empty__" ? "" : value)
                            }
                            defaultValue={field.value || "__empty__"}
                            value={field.value || "__empty__"}
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Seleccione una nacionalidad" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="__empty__">
                                Sin seleccionar
                              </SelectItem>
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

                    {accountType === "GUIA" && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-border">
                        <div className="space-y-2">
                          <FormLabel>Especialidad turística</FormLabel>
                          <Input
                            value={especialidadGuia}
                            onChange={(e) => setEspecialidadGuia(e.target.value)}
                            placeholder="Ej: Historia, Arte Urbano, Ecoturismo"
                          />
                        </div>
                        <div className="space-y-2">
                          <FormLabel>Años de experiencia</FormLabel>
                          <Input
                            type="number"
                            min={0}
                            max={50}
                            value={experienciaGuia}
                            onChange={(e) => setExperienciaGuia(e.target.value)}
                          />
                        </div>
                        <div className="space-y-2 md:col-span-2">
                          <FormLabel>Resumen profesional / Biografía (opcional)</FormLabel>
                          <Input
                            value={biografiaGuia}
                            onChange={(e) => setBiografiaGuia(e.target.value)}
                            placeholder="Cuéntanos tu experiencia guiando recorridos en Medellín..."
                          />
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-4">
                      <FormField
                        control={form.control}
                        name="email"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Correo electrónico</FormLabel>
                            <FormControl>
                              <Input
                                type="text"
                                inputMode="email"
                                autoComplete="email"
                                placeholder="usuario@ejemplo.com"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="password"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Contraseña</FormLabel>
                            <FormControl>
                              <PasswordInput {...field} />
                            </FormControl>
                            {passwordValue ? (
                              <PasswordHint ok={passwordStrong}>
                                Mínimo 8 caracteres, mayúscula, minúscula y número
                              </PasswordHint>
                            ) : undefined}
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="confirmPassword"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Confirmar contraseña</FormLabel>
                            <FormControl>
                              <PasswordInput {...field} />
                            </FormControl>
                            {confirmPasswordValue ? (
                              <PasswordHint ok={passwordsMatch}>
                                Las contraseñas{" "}
                                {passwordsMatch ? "coinciden" : "no coinciden"}
                              </PasswordHint>
                            ) : undefined}
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </section>

                  <div className="pt-4">
                    <SubmitButton
                      loading={loading}
                      loadingText={
                        accountType === "GUIA"
                          ? "Enviando solicitud..."
                          : "Creando cuenta..."
                      }
                    >
                      {accountType === "GUIA"
                        ? "Enviar Solicitud como Guía Turístico"
                        : "Crear Cuenta de Turista"}
                    </SubmitButton>
                  </div>
                </form>
              </Form>
            )
          )}
        </CardContent>

        <CardFooter className="flex flex-col space-y-2 px-8 pb-8">
          <div className="text-sm text-center text-muted-foreground">
            ¿Ya tienes una cuenta?{" "}
            <a
              href="/login"
              className="text-primary hover:underline font-medium"
            >
              Inicia sesión aquí
            </a>
          </div>
        </CardFooter>
      </Card>
    </div>
  );
}
