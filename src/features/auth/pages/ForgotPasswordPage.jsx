import { useState } from "react";
import { SubmitButton } from "../components/SubmitButton";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from "@/shared/components/ui/card";
import { Mail, Check, KeyRound } from "lucide-react";
import { useLoading } from "../hooks/useAuthForm";
import { authServices } from "../authServices";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { forgotPasswordSchema } from "../validations/authValidation";
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from "@/shared/components/ui/form";
import { Input } from "@/shared/components/ui/input";

export function ForgotPasswordPage() {
  const [result, setResult] = useState(null);
  const [requestError, setRequestError] = useState("");
  const form = useForm({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      email: "",
    },
  });

  const { loading, runWithLoading } = useLoading();

  const handleSubmit = (data) => {
    setRequestError("");
    void runWithLoading(async () => {
      try {
        const response = await authServices.forgotPassword(data.email);
        setResult(response ?? { message: "Si el correo existe, recibirás un enlace de recuperación." });
      } catch (error) {
        setRequestError(error instanceof Error ? error.message : "No fue posible procesar la solicitud de recuperación.");
      }
    });
  };

  if (!result) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-background to-secondary/5 p-4">
        <Card className="w-full max-w-md shadow-xl">
          <CardHeader className="space-y-4 text-center pb-6">
            <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
              <Mail className="h-8 w-8 text-primary" />
            </div>
            <div>
              <CardTitle className="text-3xl">Recuperar Contraseña</CardTitle>
              <CardDescription className="text-base mt-2">
                Ingresa tu correo electrónico y generaremos un enlace seguro con expiración de 30 minutos
              </CardDescription>
            </div>
          </CardHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
              <CardContent className="space-y-4 px-8 pb-4">
                {requestError && (
                  <p
                    role="alert"
                    className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
                  >
                    {requestError}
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
              </CardContent>
              <CardFooter className="flex flex-col space-y-4 px-8 pb-8">
                <SubmitButton loading={loading} loadingText="Generando enlace...">
                  Enviar Enlace de Recuperación
                </SubmitButton>
                <div className="text-sm text-center">
                  <a
                    href="/login"
                    className="text-primary hover:underline font-medium"
                  >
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

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-background to-secondary/5 p-4">
      <Card className="w-full max-w-md shadow-xl">
        <CardHeader className="space-y-4 text-center pb-4">
          <div className="mx-auto w-16 h-16 rounded-full bg-success/10 flex items-center justify-center">
            <Check className="h-8 w-8 text-success" />
          </div>
          <div>
            <CardTitle className="text-2xl">Solicitud Procesada</CardTitle>
            <CardDescription className="text-sm mt-2">
              {result.message || "Revisa tu correo electrónico para restablecer tu contraseña."}
            </CardDescription>
          </div>
        </CardHeader>

        {result.resetPath && (
          <CardContent className="px-8 pb-4">
            <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <KeyRound className="h-4 w-4 text-primary shrink-0" />
                <span>Enlace de recuperación (Entorno Local)</span>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Válido por <strong>{result.expiresInMinutes ?? 30} minutos</strong> y de un solo uso. Haz clic abajo para establecer tu nueva contraseña:
              </p>
              <Button asChild className="w-full">
                <a href={result.resetPath}>Restablecer Contraseña Ahora</a>
              </Button>
            </div>
          </CardContent>
        )}

        <CardFooter className="flex flex-col space-y-3 px-8 pb-8">
          <Button
            onClick={() => (window.location.href = "/login")}
            variant={result.resetPath ? "outline" : "default"}
            className="w-full"
          >
            Volver a Iniciar Sesión
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setResult(null);
              setRequestError("");
            }}
            className="w-full"
          >
            Solicitar otro enlace
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
