import { useState } from "react";
import { PasswordInput } from "../components/PasswordInput";
import { SubmitButton } from "../components/SubmitButton";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from "@/shared/components/ui/card";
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
import { Building2 } from "lucide-react";
import { useLocation } from "react-router";

export function LoginPage() {
  const location = useLocation();
  const queryRedirect = new URLSearchParams(window.location.search).get("redirect");
  const requestedRedirect = location.state?.from || queryRedirect;
  const redirectTo =
    requestedRedirect?.startsWith("/") && !requestedRedirect.startsWith("//")
      ? requestedRedirect
      : null;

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

  const handleLogin = (data) => {
    setLoginError("");
    void runWithLoading(async () => {
      try {
        await authServices.login({
          correo: data.email.trim().toLowerCase(),
          password: data.password,
          redirectTo,
        });
      } catch (error) {
        setLoginError(error instanceof Error ? error.message : "No fue posible iniciar sesión.");
      }
    });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-background to-secondary/5 p-4">
      <Card className="w-full max-w-md shadow-xl">
        <CardHeader className="space-y-3 text-center pb-4">
          <div className="mx-auto w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center">
            <Building2 className="h-7 w-7 text-primary" />
          </div>
          <div>
            <CardTitle className="text-2xl">Bienvenido a Arte Tours</CardTitle>
            <CardDescription className="text-sm mt-1">
              Ingresa tus credenciales para acceder a tu cuenta
            </CardDescription>
          </div>
        </CardHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleLogin)} className="space-y-4">
            <CardContent className="space-y-4 px-8 pb-4">
              {loginError && (
                <p
                  role="alert"
                  className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
                >
                  {loginError}
                </p>
              )}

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
                Iniciar sesión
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
      </Card>
    </div>
  );
}
