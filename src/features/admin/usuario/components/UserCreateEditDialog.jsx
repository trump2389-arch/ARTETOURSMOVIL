import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, } from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { PhoneInput, NumericInput } from "@/shared/components/PhoneInput";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, } from "@/shared/components/ui/select";
import { Button } from "@/shared/components/ui/button";
import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage, } from "@/shared/components/ui/form";
import { ESTADO_USUARIO_OPTIONS } from "@/shared/constants/dbEnums";
import { USER_DEPARTMENT_OPTIONS, USER_ROLE_OPTIONS, userServices } from "../userServices";
import { userCreateSchema, userEditSchema } from "../validations/userValidation";

export function UserCreateEditDialog({ open, onOpenChange, formData, setFormData, onSubmit, isEdit = false, }) {
    const schema = isEdit ? userEditSchema : userCreateSchema;
    const form = useForm({
        resolver: zodResolver(schema),
        defaultValues: formData,
        mode: "onSubmit",
    });

    const [roleOptions, setRoleOptions] = useState(USER_ROLE_OPTIONS);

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
            form.reset(formData);
        }
    }, [open, formData, form]);

    const handleSubmit = form.handleSubmit(async (data) => {
        const payload = {
            cedula: data.cedula,
            nombre: data.firstName,
            apellido: data.lastName,
            correo: data.correo,
            telefono: data.telefono,
            estado: data.estado,
            cargo: data.cargo,
            departamento: data.departamento,
            rol_ids: data.rolId != null ? [Number(data.rolId)] : [],
            rolId: data.rolId,
        };
        await onSubmit(payload);
    });

    return (<Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[680px]">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Editar Usuario" : "Crear Nuevo Usuario"}</DialogTitle>
          <DialogDescription>
            {isEdit ? "Actualiza la información del usuario" : "Ingresa los datos del nuevo usuario"}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={handleSubmit} className="space-y-0">
            <div className="max-h-[70vh] overflow-y-auto py-4 pr-2">
              <section className="space-y-4">
                <div>
                  <h3 className="text-sm font-semibold">Datos personales</h3>
                  <p className="text-sm text-muted-foreground">Información de contacto del usuario.</p>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="cedula"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Cédula</FormLabel>
                    <FormControl>
                      <NumericInput name={field.name} value={field.value} onBlur={field.onBlur} maxLength={10} placeholder="1234567890" onChange={(digits) => {
                        field.onChange(digits);
                        setFormData({ ...formData, cedula: digits });
                      }}/>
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
                    <FormLabel>Nombre</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Juan" onChange={(e) => {
                        field.onChange(e);
                        setFormData({ ...formData, firstName: e.target.value });
                      }}/>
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
                      <Input {...field} placeholder="Pérez" onChange={(e) => {
                        field.onChange(e);
                        setFormData({ ...formData, lastName: e.target.value });
                      }}/>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="correo"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Correo Electrónico</FormLabel>
                    <FormControl>
                      <Input
                        type="text"
                        inputMode="email"
                        autoComplete="email"
                        {...field}
                        placeholder="juan@ejemplo.com"
                        onChange={(e) => {
                          field.onChange(e);
                          setFormData({ ...formData, correo: e.target.value });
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
                      <PhoneInput name={field.name} value={field.value} onBlur={field.onBlur} onChange={(next) => {
                        field.onChange(next);
                        setFormData({ ...formData, telefono: next });
                      }}/>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
                </div>
              </section>

              <section className="mt-6 space-y-4 border-t pt-5">
                <div>
                  <h3 className="text-sm font-semibold">Información laboral</h3>
                  <p className="text-sm text-muted-foreground">Asigna el rol, estado y área de trabajo.</p>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="rolId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Rol</FormLabel>
                    <Select
                      onValueChange={(value) => {
                        field.onChange(value);
                        setFormData({ ...formData, rolId: value });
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
                      <Input {...field} placeholder="Ej: Gerente de Operaciones" value={field.value ?? ""} onChange={(e) => {
                        field.onChange(e);
                        setFormData({ ...formData, cargo: e.target.value });
                      }}/>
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
                    <FormLabel>Área de trabajo</FormLabel>
                    <Select
                      onValueChange={(value) => {
                        field.onChange(value);
                        setFormData({ ...formData, departamento: value });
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
                </div>
                <FormField
                  control={form.control}
                  name="estado"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Estado</FormLabel>
                      <Select onValueChange={(value) => {
                        field.onChange(value);
                        setFormData({ ...formData, estado: value });
                      }} value={field.value}>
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
              </section>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? "Procesando..." : isEdit ? "Guardar Cambios" : "Crear Usuario"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>);
}
