import { z } from "zod";
import {
  nameSchema,
  emailLowercaseSchema,
  optionalPhoneSchema,
  requiredBigIntSchema,
  estadoUsuarioSchema,
  tipoDocumentoSchema,
  nonEmptyArraySchema,
  optionalLongText,
  requiredString,
  optionalColorSchema,
  shortTextSchema,
} from "@/shared/validations/sharedSchemas";

const cedulaSchema = z
  .string({ required_error: "El número de documento es obligatorio.", invalid_type_error: "El número de documento es obligatorio." })
  .trim()
  .min(1, "El número de documento es obligatorio.")
  .regex(/^[A-Za-z0-9-]+$/, "El documento solo puede contener letras o números.")
  .min(5, "El documento debe tener al menos 5 caracteres.")
  .max(20, "El documento no puede tener más de 20 caracteres.");

const telefonoSoloNumeros = optionalPhoneSchema;

export const userCreateSchema = z.object({
  tipo_documento: tipoDocumentoSchema,
  cedula: cedulaSchema,
  firstName: nameSchema("Nombre obligatorio"),
  lastName: nameSchema("Apellido obligatorio"),
  correo: emailLowercaseSchema,
  password: z
    .string({ required_error: "La contraseña es obligatoria." })
    .trim()
    .min(8, "La contraseña debe tener al menos 8 caracteres."),
  telefono: telefonoSoloNumeros,
  rolId: requiredBigIntSchema("Seleccione un rol."),
  estado: estadoUsuarioSchema,
  cargo: optionalLongText(120),
  departamento: optionalLongText(120),
});

export const userEditSchema = z.object({
  tipo_documento: tipoDocumentoSchema,
  cedula: cedulaSchema,
  firstName: nameSchema("Nombre obligatorio"),
  lastName: nameSchema("Apellido obligatorio"),
  correo: emailLowercaseSchema,
  password: z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || val.length >= 8, {
      message: "La contraseña debe tener al menos 8 caracteres.",
    }),
  telefono: telefonoSoloNumeros,
  rolId: requiredBigIntSchema("Seleccione un rol."),
  estado: estadoUsuarioSchema,
  cargo: optionalLongText(120),
  departamento: optionalLongText(120),
});

export const roleSchema = z.object({
  nombre: shortTextSchema("Nombre rol", 50).transform((v) => v.trim().toLocaleUpperCase("es-CO")),
  descripcion: optionalLongText(255),
  activo: z.boolean().default(true),
  permisosIds: z.array(requiredBigIntSchema()).default([]),
});
