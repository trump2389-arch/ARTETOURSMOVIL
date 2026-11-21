import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle, } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { PhoneInput } from "@/shared/components/PhoneInput";
import { Button } from "@/shared/components/ui/button";
import { Switch } from "@/shared/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, } from "@/shared/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, } from "@/shared/components/ui/form";
import { User, Bell, Shield, Settings2, CreditCard, Zap, Save, Eye, EyeOff, Upload, Trash2 } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/shared/components/ui/avatar";
import { COUNTRY_OPTIONS, getCitiesForCountry } from "@/shared/constants/locationOptions";
import {
    profileSchema,
    notificationsSchema,
    securitySchema,
    preferencesSchema,
    billingSchema,
    integrationsSchema,
} from "../validations/settingsValidation";

const iconMap = { User, Bell, Shield, Settings2, CreditCard, Zap };

export function SettingsTabsWrapper({ activeTab, onTabChange, children }) {
    const tabs = [
        { value: "profile", label: "Perfil", icon: "User" },
        { value: "notifications", label: "Notificaciones", icon: "Bell" },
        { value: "security", label: "Seguridad", icon: "Shield" },
        { value: "preferences", label: "Preferencias", icon: "Settings2" },
        { value: "billing", label: "Facturación", icon: "CreditCard" },
        { value: "integrations", label: "Integraciones", icon: "Zap" },
    ];
    return (<Tabs value={activeTab} onValueChange={onTabChange}>
      <TabsList className="grid grid-cols-3 md:grid-cols-6 mb-6">
        {tabs.map((tab) => {
            const Icon = iconMap[tab.icon];
            return (<TabsTrigger key={tab.value} value={tab.value} className="gap-2">
              <Icon className="h-4 w-4"/>
              <span className="hidden md:inline">{tab.label}</span>
            </TabsTrigger>);
        })}
      </TabsList>
      {children}
    </Tabs>);
}

export function SectionCard({ title, description, onSave, children, saveLabel = "Guardar cambios" }) {
    return (<Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>{children}</CardContent>
      <CardFooter className="flex justify-end border-t pt-4">
        <Button type="submit" onClick={onSave}>
          <Save className="h-4 w-4 mr-2"/>
          {saveLabel}
        </Button>
      </CardFooter>
    </Card>);
}

export function ProfileForm({ profile, onChange, onSave }) {
    const fileInputRef = useRef(null);
    const form = useForm({
        defaultValues: profile,
        resolver: zodResolver(profileSchema),
    });

    useEffect(() => {
        form.reset(profile);
    }, [profile, form]);

    useEffect(() => {
        const subscription = form.watch((value) => {
            onChange(value);
        });
        return () => subscription.unsubscribe();
    }, [form, onChange]);

    const handlePhotoSelect = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!["image/png", "image/jpeg", "image/jpg", "image/webp"].includes(file.type)) {
            toast.error("Selecciona una imagen válida en formato PNG, JPG o WEBP.");
            e.target.value = "";
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            toast.error("La imagen no debe superar los 5MB.");
            e.target.value = "";
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement("canvas");
                const MAX_SIZE = 320;
                let width = img.width;
                let height = img.height;
                if (width > height && width > MAX_SIZE) {
                    height = Math.round((height * MAX_SIZE) / width);
                    width = MAX_SIZE;
                } else if (height > MAX_SIZE) {
                    width = Math.round((width * MAX_SIZE) / height);
                    height = MAX_SIZE;
                }
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext("2d");
                if (ctx) {
                    ctx.drawImage(img, 0, 0, width, height);
                    const dataUrl = canvas.toDataURL("image/jpeg", 0.88);
                    form.setValue("foto_url", dataUrl, { shouldDirty: true });
                    onChange({ ...form.getValues(), foto_url: dataUrl });
                    toast.success("Foto cargada. Haz clic en 'Guardar cambios' para confirmar.");
                }
            };
            img.src = String(reader.result);
        };
        reader.readAsDataURL(file);
        e.target.value = "";
    };

    const handleRemovePhoto = () => {
        form.setValue("foto_url", "", { shouldDirty: true });
        onChange({ ...form.getValues(), foto_url: "" });
    };

    const handleSubmit = form.handleSubmit((data) => {
        onSave(data);
    });

    const currentPhoto = form.watch("foto_url");

    return (<TabsContent value="profile">
      <Form {...form}>
        <form onSubmit={handleSubmit}>
          <SectionCard title="Información del Perfil" description="Actualiza tus datos personales y profesionales" onSave={handleSubmit}>
            <div className="flex items-center gap-6 mb-6">
              <Avatar
                className="h-20 w-20 cursor-pointer ring-2 ring-primary/20 hover:ring-primary/50 transition"
                onClick={() => fileInputRef.current?.click()}
                title="Haz clic para cambiar tu foto"
              >
                {currentPhoto ? (
                  <AvatarImage src={currentPhoto} alt="Foto de perfil" className="object-cover" />
                ) : null}
                <AvatarFallback className="text-xl bg-primary text-primary-foreground">
                  {(form.watch("fullName") || "").split(" ").map((w) => w[0]).join("").slice(0, 2)}
                </AvatarFallback>
              </Avatar>
              <div className="space-y-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/jpg,image/webp"
                  className="hidden"
                  onChange={handlePhotoSelect}
                />
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="h-4 w-4 mr-1.5" />
                    Cambiar foto
                  </Button>
                  {currentPhoto ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      type="button"
                      className="text-destructive hover:text-destructive"
                      onClick={handleRemovePhoto}
                    >
                      <Trash2 className="h-4 w-4 mr-1" />
                      Quitar
                    </Button>
                  ) : null}
                </div>
                <p className="text-xs text-muted-foreground">PNG o JPG, máximo 5MB</p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="fullName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nombre completo</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input
                        type="text"
                        inputMode="email"
                        autoComplete="email"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="phone"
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
                name="cargo"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Cargo</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="departamento"
                render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Área de trabajo</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Ej: Operaciones, Administración, Ventas..." />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </SectionCard>
        </form>
      </Form>
    </TabsContent>);
}

export function NotificationsForm({ notifications, onChange, onSave }) {
    const form = useForm({
        defaultValues: notifications,
        resolver: zodResolver(notificationsSchema),
    });

    useEffect(() => {
        form.reset(notifications);
    }, [notifications, form]);

    useEffect(() => {
        const subscription = form.watch((value) => {
            onChange(value);
        });
        return () => subscription.unsubscribe();
    }, [form, onChange]);

    const handleSubmit = form.handleSubmit((data) => {
        onSave(data);
    });

    const items = [
        { key: "notif_email_reservas", title: "Reservas por Email", desc: "Recibe email cuando haya una nueva reserva" },
        { key: "notif_email_usuarios", title: "Nuevos Clientes / Usuarios", desc: "Notifica cuando se registra un usuario" },
        { key: "notif_email_pagos", title: "Reportes / Pagos Diarios", desc: "Resumen diario y alertas de pagos" },
        { key: "notif_push_urgente", title: "Alertas Push Urgentes", desc: "Notificaciones críticas (SMS/Push)" },
        { key: "notif_push_all", title: "Notificaciones Push Generales", desc: "Notificaciones en navegador móvil" },
        { key: "notif_push_pagos", title: "Push de Pagos y Abonos", desc: "Push cada abono / confirmación de pago" },
    ];

    return (<TabsContent value="notifications">
      <Form {...form}>
        <form onSubmit={handleSubmit}>
          <SectionCard title="Preferencias de Notificaciones" description="Decide cómo y cuándo quieres ser notificado" onSave={handleSubmit}>
            <div className="space-y-4">
              {items.map(({ key, title, desc }) => (
                <FormField
                  key={key}
                  control={form.control}
                  name={key}
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between py-3 border-b last:border-0 flex-row">
                      <div>
                        <div className="font-medium">{title}</div>
                        <div className="text-sm text-muted-foreground">{desc}</div>
                      </div>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                    </FormItem>
                  )}
                />
              ))}
            </div>
          </SectionCard>
        </form>
      </Form>
    </TabsContent>);
}

export function SecurityForm({ security, onChange, onSave }) {
    const form = useForm({
        defaultValues: security,
        resolver: zodResolver(securitySchema),
    });

    useEffect(() => {
        form.reset(security);
    }, [security, form]);

    useEffect(() => {
        const subscription = form.watch((value) => {
            onChange(value);
        });
        return () => subscription.unsubscribe();
    }, [form, onChange]);

    const handleSubmit = form.handleSubmit((data) => {
        onSave(data);
    });

    return (<TabsContent value="security">
      <Form {...form}>
        <form onSubmit={handleSubmit}>
          <SectionCard title="Seguridad y Acceso" description="Cambia tu contraseña y opciones de autenticación" onSave={handleSubmit}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <FormField
                control={form.control}
                name="currentPassword"
                render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Contraseña actual</FormLabel>
                    <FormControl>
                      <Input type="password" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="newPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nueva contraseña</FormLabel>
                    <FormControl>
                      <Input type="password" {...field} />
                    </FormControl>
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
                      <Input type="password" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <div className="space-y-4 border-t pt-4">
              <FormField
                control={form.control}
                name="fa_activado"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between flex-row">
                    <div>
                      <div className="font-medium">Autenticación de dos factores (2FA)</div>
                      <div className="text-sm text-muted-foreground">Añade una capa extra de seguridad</div>
                    </div>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="session_timeout_min"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between flex-row">
                    <div>
                      <div className="font-medium">Tiempo de expiración de sesión (minutos)</div>
                      <div className="text-sm text-muted-foreground">Tiempo de inactividad permitido</div>
                    </div>
                    <FormControl>
                      <Input
                        className="w-32"
                        type="number"
                        min={1}
                        max={480}
                        {...field}
                        onChange={(e) => field.onChange(Number(e.target.value))}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="alert_sesiones_nuevas"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between flex-row">
                    <div>
                      <div className="font-medium">Alertar sesiones nuevas</div>
                      <div className="text-sm text-muted-foreground">Email cuando se detecte un login desde un dispositivo nuevo</div>
                    </div>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>
          </SectionCard>
        </form>
      </Form>
    </TabsContent>);
}

export function PreferencesForm({ preferences, onChange, onSave }) {
    const form = useForm({
        defaultValues: preferences,
        resolver: zodResolver(preferencesSchema),
    });

    useEffect(() => {
        form.reset(preferences);
    }, [preferences, form]);

    useEffect(() => {
        const subscription = form.watch((value) => {
            onChange(value);
        });
        return () => subscription.unsubscribe();
    }, [form, onChange]);

    const handleSubmit = form.handleSubmit((data) => {
        onSave(data);
    });

    return (<TabsContent value="preferences">
      <Form {...form}>
        <form onSubmit={handleSubmit}>
          <SectionCard title="Preferencias Generales" description="Personaliza la apariencia y comportamiento" onSave={handleSubmit}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <FormField
                control={form.control}
                name="idioma"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Idioma</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="es">Español</SelectItem>
                        <SelectItem value="en">English</SelectItem>
                        <SelectItem value="pt">Português</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="moneda"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Moneda</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="COP">COP (Peso Colombiano)</SelectItem>
                        <SelectItem value="USD">USD (Dólar)</SelectItem>
                        <SelectItem value="EUR">EUR (Euro)</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="zona_horaria"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Zona horaria</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="America/Bogota">America/Bogota</SelectItem>
                        <SelectItem value="America/Mexico_City">CDMX</SelectItem>
                        <SelectItem value="UTC">UTC</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="formato_fecha"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Formato de fecha</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="DD/MM/YYYY">DD/MM/YYYY</SelectItem>
                        <SelectItem value="MM/DD/YYYY">MM/DD/YYYY</SelectItem>
                        <SelectItem value="YYYY-MM-DD">YYYY-MM-DD</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="pestana_default"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Página de inicio</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="dashboard">Dashboard</SelectItem>
                        <SelectItem value="bookings">Reservas</SelectItem>
                        <SelectItem value="tours">Tours</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="vista_compacta"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between border-t pt-4 flex-row">
                  <div>
                    <div className="font-medium">Vista compacta</div>
                    <div className="text-sm text-muted-foreground">Más información por pantalla</div>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />
          </SectionCard>
        </form>
      </Form>
    </TabsContent>);
}

export function BillingForm({ billing, onChange, onSave }) {
    const form = useForm({
        defaultValues: billing,
        resolver: zodResolver(billingSchema),
    });

    useEffect(() => {
        form.reset(billing);
    }, [billing, form]);

    useEffect(() => {
        const subscription = form.watch((value) => {
            onChange(value);
        });
        return () => subscription.unsubscribe();
    }, [form, onChange]);

    const handleSubmit = form.handleSubmit((data) => {
        onSave(data);
    });

    return (<TabsContent value="billing">
      <Form {...form}>
        <form onSubmit={handleSubmit}>
          <SectionCard title="Facturación" description="Información para emisión de facturas" onSave={handleSubmit}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="factura_empresa"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Empresa</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="factura_nit"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>NIT / Identificación</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="factura_direccion"
                render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Dirección</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="factura_pais"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>País</FormLabel>
                    <Select
                      value={COUNTRY_OPTIONS.some((opt) => opt.value === field.value) ? field.value : (field.value || undefined)}
                      onValueChange={(value) => {
                        field.onChange(value);
                        form.setValue("factura_ciudad", "");
                      }}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Seleccionar país..." />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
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
                name="factura_ciudad"
                render={({ field }) => {
                  const country = form.watch("factura_pais");
                  const cityOptions = getCitiesForCountry(country, field.value);
                  return (
                    <FormItem>
                      <FormLabel>Ciudad</FormLabel>
                      <Select
                        value={field.value || undefined}
                        onValueChange={field.onChange}
                        disabled={!country}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder={country ? "Seleccionar ciudad..." : "Selecciona primero un país"} />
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
                  );
                }}
              />
              <FormField
                control={form.control}
                name="factura_email"
                render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Email de facturación</FormLabel>
                    <FormControl>
                      <Input
                        type="text"
                        inputMode="email"
                        autoComplete="email"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </SectionCard>
        </form>
      </Form>
    </TabsContent>);
}

export function IntegrationsForm({ integrations, onChange, onSave }) {
    const form = useForm({
        defaultValues: integrations,
        resolver: zodResolver(integrationsSchema),
    });
    const [showStripeKey, setShowStripeKey] = useState(false);
    const [showSmtpPass, setShowSmtpPass] = useState(false);

    useEffect(() => {
        form.reset(integrations);
    }, [integrations, form]);

    useEffect(() => {
        const subscription = form.watch((value) => {
            onChange(value);
        });
        return () => subscription.unsubscribe();
    }, [form, onChange]);

    const handleSubmit = form.handleSubmit((data) => {
        onSave(data);
    });

    return (<TabsContent value="integrations">
      <Form {...form}>
        <form onSubmit={handleSubmit}>
          <SectionCard title="Integraciones" description="Conecta servicios externos con el panel" onSave={handleSubmit}>
            <div className="space-y-6">
              <div className="p-4 border rounded-lg space-y-3">
                <FormField
                  control={form.control}
                  name="stripe_enabled"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between flex-row">
                      <div>
                        <div className="font-medium">Stripe (Pagos)</div>
                        <div className="text-sm text-muted-foreground">Recibe pagos online</div>
                      </div>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="stripe_api_key"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>API Key Stripe</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Input
                            type={showStripeKey ? "text" : "password"}
                            {...field}
                            value={field.value ?? ""}
                            className="pr-10"
                            placeholder="sk_live_••••••••••••••••"
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                            onClick={() => setShowStripeKey((s) => !s)}
                            tabIndex={-1}
                          >
                            {showStripeKey ? (
                              <EyeOff className="h-4 w-4 text-muted-foreground" />
                            ) : (
                              <Eye className="h-4 w-4 text-muted-foreground" />
                            )}
                          </Button>
                        </div>
                      </FormControl>
                      <p className="text-xs text-muted-foreground">
                        La clave se almacena encriptada y nunca se expone al cliente.
                      </p>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="p-4 border rounded-lg space-y-3">
                <FormField
                  control={form.control}
                  name="whatsapp_habilitado"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between flex-row">
                      <div>
                        <div className="font-medium">WhatsApp Business</div>
                        <div className="text-sm text-muted-foreground">Notificaciones automatizadas</div>
                      </div>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="whatsapp_numero"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Número de WhatsApp</FormLabel>
                      <FormControl>
                        <PhoneInput value={field.value} onChange={field.onChange} onBlur={field.onBlur} name={field.name} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="p-4 border rounded-lg space-y-3">
                <FormField
                  control={form.control}
                  name="google_habilitado"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between flex-row">
                      <div>
                        <div className="font-medium">Google Analytics</div>
                        <div className="text-sm text-muted-foreground">Analítica web</div>
                      </div>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="google_analytics_id"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Measurement ID</FormLabel>
                      <FormControl>
                        <Input {...field} value={field.value ?? ""} placeholder="G-XXXXXXX" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="p-4 border rounded-lg space-y-3">
                <div className="font-medium">Servidor de correo SMTP</div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <FormField
                    control={form.control}
                    name="smtp_host"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Host</FormLabel>
                        <FormControl>
                          <Input {...field} value={field.value ?? ""} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="smtp_port"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Puerto</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            {...field}
                            onChange={(e) => field.onChange(Number(e.target.value))}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="smtp_tls"
                    render={({ field }) => (
                      <FormItem className="flex items-end justify-between pb-3 flex-row">
                        <FormLabel className="mb-0">TLS / STARTTLS</FormLabel>
                        <FormControl>
                          <Switch checked={field.value} onCheckedChange={field.onChange} />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="smtp_usuario"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Usuario SMTP</FormLabel>
                        <FormControl>
                          <Input {...field} value={field.value ?? ""} placeholder="usuario@tudominio.com" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="smtp_password"
                    render={({ field }) => (
                      <FormItem className="md:col-span-2">
                        <FormLabel>Contraseña SMTP</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Input
                              type={showSmtpPass ? "text" : "password"}
                              {...field}
                              value={field.value ?? ""}
                              className="pr-10"
                              placeholder="••••••••••••"
                            />
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                              onClick={() => setShowSmtpPass((s) => !s)}
                              tabIndex={-1}
                            >
                              {showSmtpPass ? (
                                <EyeOff className="h-4 w-4 text-muted-foreground" />
                              ) : (
                                <Eye className="h-4 w-4 text-muted-foreground" />
                              )}
                            </Button>
                          </div>
                        </FormControl>
                        <p className="text-xs text-muted-foreground">
                          Se recomienda usar contraseñas de aplicaciones (OAuth2 en producción).
                        </p>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>
            </div>
          </SectionCard>
        </form>
      </Form>
    </TabsContent>);
}
