import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, X, KeyRound, AlertTriangle, CheckCircle2 } from "lucide-react";
import { PasswordInput } from "../components/PasswordInput";
import { SubmitButton } from "../components/SubmitButton";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from "@/shared/components/ui/card";
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from "@/shared/components/ui/form";
import { useLoading } from "../hooks/useAuthForm";
import { authServices } from "../authServices";
import { resetPasswordSchema } from "../validations/authValidation";

function PasswordHint({ ok, children }) {
  return (
    <div className="flex items-center gap-2 text-xs">
      {ok ? <Check className="h-3 w-3 text-success" /> : <X className="h-3 w-3 text-destructive" />}
      <span className={ok ? "text-success" : "text-destructive"}>{children}</span>
    </div>
  );
}

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = (searchParams.get("token") || "").trim();

  const [tokenState, setTokenState] = useState({
    status: token ? "checking" : "invalid",
    correo: "",
    message: token ? "" : "El enlace de recuperación está incompleto o no contiene un token válido.",
  });
  const [submitError, setSubmitError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const form = useForm({
    resolver: zodResolver(resetPasswordSchema),
    mode: "onChange",
    defaultValues: {
      newPassword: "",
      confirmPassword: "",
    },
  });

  const { loading, runWithLoading } = useLoading();

  useEffect(() => {
    if (!token) return;
    let active = true;
    authServices
      .validateResetToken(token)
      .then((res) => {
        if (!active) return;
        if (res?.valid) {
          setTokenState({ status: "valid", correo: res.correo || "", message: "" });
        } else {
          setTokenState({
            status: "invalid",
            correo: "",
            message: res?.message || "El enlace de recuperación no es válido o ha expirado.",
          });
        }
      })
      .catch((error) => {
        if (!active) return;
        setTokenState({
          status: "invalid",
          correo: "",
          message: error instanceof Error ? error.message : "No se pudo validar el enlace de recuperación.",
        });
      });
    return () => {
      active = false;
    };
  }, [token]);

  const newPasswordValue = form.watch("newPassword");
  const confirmPasswordValue = form.watch("confirmPassword");
  const passwordStrong = authServices.validatePasswordStrength(newPasswordValue);
  const passwordsMatch = authServices.validatePasswordsMatch(newPasswordValue, confirmPasswordValue);

  const handleSubmit = (data) => {
    setSubmitError("");
    void runWithLoading(async () => {
      try {
        const res = await authServices.confirmResetPassword({
          token,
          newPassword: data.newPassword,
        });
        setSuccessMessage(res?.message || "Tu contraseña ha sido restablecida correctamente.");
      } catch (error) {
        setSubmitError(error instanceof Error ? error.message : "No fue posible restablecer la contraseña.");
      }
    });
  };

  if (tokenState.status === "checking") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-background to-secondary/5 p-4">
        <Card className="w-full max-w-md shadow-xl p-8 text-center space-y-3">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="text-sm text-muted-foreground">Validando enlace de recuperación...</p>
        </Card>
      </div>
    );
  }

  if (successMessage) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-background to-secondary/5 p-4">
        <Card className="w-full max-w-md shadow-xl">
          <CardHeader className="space-y-4 text-center pb-4">
            <div className="mx-auto w-16 h-16 rounded-full bg-success/10 flex items-center justify-center">
              <CheckCircle2 className="h-8 w-8 text-success" />
            </div>
            <div>
              <CardTitle className="text-2xl">Contraseña Actualizada</CardTitle>
              <CardDescription className="text-sm mt-2">{successMessage}</CardDescription>
            </div>
          </CardHeader>
          <CardFooter className="px-8 pb-8">
            <Button onClick={() => (window.location.href = "/login")} className="w-full">
              Ir a Iniciar Sesión
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  if (tokenState.status === "invalid") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-background to-secondary/5 p-4">
        <Card className="w-full max-w-md shadow-xl border-destructive/30">
          <CardHeader className="space-y-4 text-center pb-4">
            <div className="mx-auto w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center">
              <AlertTriangle className="h-8 w-8 text-destructive" />
            </div>
            <div>
              <CardTitle className="text-2xl">Enlace Inválido o Expirado</CardTitle>
              <CardDescription className="text-sm mt-2">{tokenState.message}</CardDescription>
            </div>
          </CardHeader>
          <CardFooter className="flex flex-col space-y-3 px-8 pb-8">
            <Button onClick={() => (window.location.href = "/forgot-password")} className="w-full">
              Solicitar Nuevo Enlace
            </Button>
            <Button variant="outline" onClick={() => (window.location.href = "/login")} className="w-full">
              Volver a Iniciar Sesión
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-background to-secondary/5 p-4">
      <Card className="w-full max-w-md shadow-xl">
        <CardHeader className="space-y-4 text-center pb-6">
          <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
            <KeyRound className="h-8 w-8 text-primary" />
          </div>
          <div>
            <CardTitle className="text-2xl">Restablecer Contraseña</CardTitle>
            <CardDescription className="text-sm mt-2">
              Ingresa una nueva contraseña segura para <strong>{tokenState.correo}</strong>
            </CardDescription>
          </div>
        </CardHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <CardContent className="space-y-4 px-8 pb-4">
              {submitError && (
                <p
                  role="alert"
                  className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
                >
                  {submitError}
                </p>
              )}

              <FormField
                control={form.control}
                name="newPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nueva Contraseña</FormLabel>
                    <FormControl>
                      <PasswordInput {...field} />
                    </FormControl>
                    {newPasswordValue ? (
                      <PasswordHint ok={passwordStrong}>
                        Mínimo 8 caracteres, mayúscula, minúscula y número
                      </PasswordHint>
                    ) : null}
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="confirmPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Confirmar Nueva Contraseña</FormLabel>
                    <FormControl>
                      <PasswordInput {...field} />
                    </FormControl>
                    {confirmPasswordValue ? (
                      <PasswordHint ok={passwordsMatch}>
                        Las contraseñas {passwordsMatch ? "coinciden" : "no coinciden"}
                      </PasswordHint>
                    ) : null}
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>

            <CardFooter className="flex flex-col space-y-4 px-8 pb-8">
              <SubmitButton loading={loading} loadingText="Guardando contraseña...">
                Guardar Nueva Contraseña
              </SubmitButton>
              <div className="text-sm text-center">
                <a href="/login" className="text-primary hover:underline font-medium">
                  Volver a Iniciar Sesión
                </a>
              </div>
            </CardFooter>
          </form>
        </Form>
      </Card>
    </div>
  );
}
