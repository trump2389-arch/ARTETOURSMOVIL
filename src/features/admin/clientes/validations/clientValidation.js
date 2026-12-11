import { z } from "zod";
import {
  nameSchema,
  emailLowercaseSchema,
  optionalPhoneSchema,
  estadoUsuarioSchema,
  tipoDocumentoSchema,
  documentSchema,
  optionalDateSchema,
  adultBirthDateSchema,
  generoSchema,
  optionalLongText,
} from "@/shared/validations/sharedSchemas";

const baseClientFields = {
  firstName: nameSchema("El nombre es obligatorio."),
  lastName: nameSchema("El apellido es obligatorio."),
  correo: emailLowercaseSchema,
  telefono: optionalPhoneSchema,
  estado: estadoUsuarioSchema,

  tipo_documento: z.preprocess((value) => value ?? "", tipoDocumentoSchema),
  numero_documento: documentSchema,
  fecha_nacimiento: adultBirthDateSchema(),
  genero: generoSchema,
  nacionalidad: optionalLongText(100),
  pais_residencia: optionalLongText(100),
  ciudad_residencia: optionalLongText(100),
  direccion: optionalLongText(255),
  contacto_emergencia_nombre: optionalLongText(150),
  contacto_emergencia_telefono: optionalPhoneSchema,
  contacto_emergencia_parentesco: optionalLongText(50),
  preferencias: optionalLongText(),
  observaciones: optionalLongText(),
};

const validateDocumentByType = (data, ctx) => {
  const num = String(data.numero_documento ?? "").trim();
  if (!num) return;
  if (data.tipo_documento !== "PASAPORTE" && !/^\d+$/.test(num)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["numero_documento"],
      message: "Para este tipo de documento solo se permiten dígitos.",
    });
  }
};

export const clientCreateSchema = z
  .object({
    ...baseClientFields,
    password: z
      .string({ required_error: "La contraseña de acceso es obligatoria." })
      .trim()
      .min(8, "La contraseña debe tener al menos 8 caracteres."),
  })
  .superRefine(validateDocumentByType);

export const clientEditSchema = z
  .object({
    ...baseClientFields,
    password: z
      .string()
      .trim()
      .optional()
      .refine((val) => !val || val.length >= 8, {
        message: "La contraseña debe tener al menos 8 caracteres.",
      }),
  })
  .superRefine(validateDocumentByType);

export const clientSchema = clientEditSchema;
