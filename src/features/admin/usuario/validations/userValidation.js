import { z } from "zod";
import {
  nameSchema,
  emailLowercaseSchema,
  optionalPhoneSchema,
  requiredBigIntSchema,
  estadoUsuarioSchema,
  nonEmptyArraySchema,
  optionalLongText,
  requiredString,
  optionalColorSchema,
  shortTextSchema,
} from "@/shared/validations/sharedSchemas";

const cedulaSchema = z
  .string({ required_error: "La cédula es obligatoria.", invalid_type_error: "La cédula es obligatoria." })
  .trim()
  .min(1, "La cédula es obligatoria.")
  .regex(/^\d+$/, "La cédula solo puede contener números.")
  .min(6, "La cédula debe tener al menos 6 dígitos.")
  .max(10, "La cédula no puede tener más de 10 dígitos.");

const telefonoSoloNumeros = optionalPhoneSchema;

export const userCreateSchema = z.object({
  cedula: cedulaSchema,
  firstName: nameSchema("Nombre obligatorio"),
  lastName: nameSchema("Apellido obligatorio"),
  correo: emailLowercaseSchema,
  telefono: telefonoSoloNumeros,
  rolId: requiredBigIntSchema("Seleccione un rol."),
  estado: estadoUsuarioSchema,
  cargo: optionalLongText(120),
  departamento: optionalLongText(120),
});

export const userEditSchema = z.object({
  cedula: cedulaSchema,
  firstName: nameSchema("Nombre obligatorio"),
  lastName: nameSchema("Apellido obligatorio"),
  correo: emailLowercaseSchema,
  telefono: telefonoSoloNumeros,
  rolId: requiredBigIntSchema("Seleccione un rol."),
  estado: estadoUsuarioSchema,
  cargo: optionalLongText(120),
  departamento: optionalLongText(120),
});

export const roleSchema = z.object({
  nombre: shortTextSchema("Nombre rol", 50),
  descripcion: optionalLongText(255),
  activo: z.boolean().default(true),
  permisosIds: z.array(requiredBigIntSchema()).default([]),
});
