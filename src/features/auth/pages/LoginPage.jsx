import { useState } from "react";
import { PasswordInput } from "../components/PasswordInput";
import { SubmitButton } from "../components/SubmitButton";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from "@/shared/components/ui/card";
import { Button } from "@/shared/components/ui/button";
import { useLoading } from "../hooks/useAuthForm";
import { authServices } from "../authServices";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema } from "../validations/authValidation";
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from "@/shared/components/ui/form";
import { Input } from "@/shared/components/ui/input";
import { Building2, ShieldCheck, Compass, UserCheck } from "lucide-react";
import { useLocation } from "react-router";

const ROLE_OPTIONS = [
  {
    key: "ADMINISTRADOR",
    title: "Administrador",
    subtitle: "Control total: Usuarios, Roles, Tours, Salidas, Clientes, Reservas, Ventas y Abonos",
    icon: ShieldCheck,
    redirectTo: "/dashboard",
  },
  {
    key: "GUIA",
    title: "Guía Turístico",
    subtitle: "Gestión operativa: Dashboard, Tours, Salidas programadas, Cupos y Reservas",
    icon: Compass,
    redirectTo: "/dashboard",
  },
  {
    key: "TURISTA",
    title: "Turista / Cliente",
    subtitle: "Experiencia cliente: Explorar Tours, Guías, crear y consultar sus Reservas",
    icon: UserCheck,
    redirectTo: "/dashboard",
  },
];

export function LoginPage() {
  const location = useLocation();
  const queryRedirect = new URLSearchParams(window.location.search).get("redirect");
  const requestedRedirect = location.state?.from || queryRedirect;
  const redirectTo = requestedRedirect?.startsWith("/") && !requestedRedirect.startsWith("//")
    ? requestedRedirect
    : "/dashboard";

  const form = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
      remember: false,
    },
  });

  const { loading, runWithLoading } = useLoading();
  const [loginError, setLoginError] = useState("");
  const [selectedRole, setSelectedRole] = useState("ADMINISTRADOR");
  const [quickLoadingRole, setQuickLoadingRole] = useState(null);

  const handleLogin = (data) => {
    setLoginError("");
    void runWithLoading(async () => {
      try {
        await authServices.login({
          correo: data.email.toLowerCase(),
          password: data.password,
          redirectTo,
          preferredRole: selectedRole,
        });
      } catch (error) {
        setLoginError(error instanceof Error ? error.message : "No fue posible iniciar sesión.");
      }
    });
  };

  const handleQuickRoleEnter = async (roleOpt) => {
    setLoginError("");
    setSelectedRole(roleOpt.key);
    setQuickLoadingRole(roleOpt.key);
    try {
      await authServices.quickLoginByRole(roleOpt.key, roleOpt.redirectTo);
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : "No fue posible entrar con este rol.");
      setQuickLoadingRole(null);
    }
  };

  const content = (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleLogin)} className="space-y-4">
        <CardContent className="space-y-4 px-8 pb-4">
          {loginError && (
            <p role="alert" className="text-sm text-destructive">
              {loginError}
            </p>
          )}

          <div className="space-y-2.5">
            <FormLabel className="text-sm font-semibold">
              Selecciona cómo deseas ingresar al sistema:
            </FormLabel>
            <div className="grid grid-cols-1 gap-2.5">
              {ROLE_OPTIONS.map((roleOpt) => {
                const Icon = roleOpt.icon;
                const isSelected = selectedRole === roleOpt.key;
                const isEntering = quickLoadingRole === roleOpt.key;
                return (
                  <div
                    key={roleOpt.key}
                    onClick={() => setSelectedRole(roleOpt.key)}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-3 cursor-pointer transition-all ${
                      isSelected
                        ? "border-primary bg-primary/10 shadow-sm"
                        : "border-border hover:border-primary/40 hover:bg-muted/30"
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                          isSelected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-foreground">
                          {roleOpt.title}
                        </div>
                        <p className="text-xs text-muted-foreground leading-snug">
                          {roleOpt.subtitle}
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant={isSelected ? "default" : "outline"}
                      className="shrink-0"
                      disabled={Boolean(quickLoadingRole) || loading}
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleQuickRoleEnter(roleOpt);
                      }}
                    >
                      {isEntering ? "Entrando..." : `Entrar como ${roleOpt.title.split(" ")[0]}`}
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="relative py-1">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-card px-2 text-muted-foreground">
                O ingresa con tu correo y contraseña
              </span>
            </div>
          </div>

          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Correo Electrónico</FormLabel>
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
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Contraseña</FormLabel>
                <FormControl>
                  <PasswordInput {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="flex items-center justify-between">
            <FormField
              control={form.control}
              name="remember"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center space-x-2 space-y-0">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                  <FormLabel className="text-sm text-muted-foreground cursor-pointer font-normal">
                    Recordarme
                  </FormLabel>
                </FormItem>
              )}
            />
            <a
              href="/forgot-password"
              className="text-sm text-primary hover:underline"
            >
              ¿Olvidaste tu contraseña?
            </a>
          </div>
        </CardContent>
        <CardFooter className="flex flex-col space-y-4 px-8 pb-8">
          <SubmitButton loading={loading} loadingText="Iniciando sesión...">
            Iniciar Sesión como {ROLE_OPTIONS.find((r) => r.key === selectedRole)?.title}
          </SubmitButton>
          <div className="text-sm text-center text-muted-foreground">
            ¿No tienes una cuenta?{" "}
            <a
              href="/register"
              className="text-primary hover:underline font-medium"
            >
              Regístrate aquí
            </a>
          </div>
        </CardFooter>
      </form>
    </Form>
  );

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-background to-secondary/5 p-4">
      <Card className="w-full max-w-lg shadow-xl">
        <CardHeader className="space-y-3 text-center pb-4">
          <div className="mx-auto w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center">
            <Building2 className="h-7 w-7 text-primary" />
          </div>
          <div>
            <CardTitle className="text-2xl">Bienvenido a Arte Tours</CardTitle>
            <CardDescription className="text-sm mt-1">
              Elige el perfil con el que deseas entrar para ver sus funciones y módulos
            </CardDescription>
          </div>
        </CardHeader>
        {content}
      </Card>
    </div>
  );
}
