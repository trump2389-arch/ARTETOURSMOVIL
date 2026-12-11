import { z } from "zod";
import {
  shortTextSchema,
  longTextSchema,
  optionalLongText,
  requiredBigIntSchema,
  nonNegativeIntSchema,
  positiveIntSchema,
  precioSchema,
  estadoTourSchema,
  estadoSalidaSchema,
  estadoGrupoSchema,
  nameSchema,
  requiredDateSchema,
  requiredString,
  optionalSelect,
} from "@/shared/validations/sharedSchemas";

export const tourSchema = z.object({
  nombre: shortTextSchema("Nombre del tour es obligatorio.", 150),
  imagen_url: z.union([z.string(), z.null(), z.undefined()])
    .transform((v) => String(v ?? "").trim())
    .refine(
      (v) =>
        !v ||
        /^https?:\/\//i.test(v) ||
        /^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(v) ||
        /^\/public\/tours\/\d+\/imagen/i.test(v),
      "Ingresa una URL válida (https://...) o sube una imagen JPG, PNG o WEBP."
    ),
  id_categoria: requiredBigIntSchema("Seleccione una categoría."),
  duracion_horas: z.union([z.number(), z.string(), z.null(), z.undefined()])
    .transform((v) => {
      const n = Number(v);
      return Number.isFinite(n) && n > 0 ? Math.min(999, n) : 3;
    }),
  capacidad_maxima: positiveIntSchema("Capacidad máxima es obligatoria."),
  precio_base: z.union([z.number(), z.string(), z.null(), z.undefined()])
    .transform((v) => {
      const n = Number(v);
      return Number.isFinite(n) && n >= 0 ? n : 0;
    }),
  estado: estadoTourSchema,
  descripcion: longTextSchema("Descripción es obligatoria.", 1500),
  punto_encuentro: shortTextSchema("Punto de encuentro es obligatorio.", 255),
  destino: optionalLongText(255),
  dificultad: optionalLongText(50),
  edad_minima: z.union([z.number(), z.string(), z.null(), z.undefined()])
    .transform((v) => (v === "" || v === null || v === undefined ? null : Math.max(0, Math.trunc(Number(v) || 0)))),
  edad_maxima: z.union([z.number(), z.string(), z.null(), z.undefined()])
    .transform((v) => (v === "" || v === null || v === undefined ? null : Math.max(0, Math.trunc(Number(v) || 0)))),
  latitud: z.union([z.number(), z.string(), z.null(), z.undefined()])
    .transform((v) => (v === "" || v === null || v === undefined || !Number.isFinite(Number(v)) ? undefined : Number(v))),
  longitud: z.union([z.number(), z.string(), z.null(), z.undefined()])
    .transform((v) => (v === "" || v === null || v === undefined || !Number.isFinite(Number(v)) ? undefined : Number(v))),
  punto_encuentro_latitud: z.union([z.number(), z.string(), z.null(), z.undefined()])
    .transform((v) => (v === "" || v === null || v === undefined || !Number.isFinite(Number(v)) ? null : Number(v))),
  punto_encuentro_longitud: z.union([z.number(), z.string(), z.null(), z.undefined()])
    .transform((v) => (v === "" || v === null || v === undefined || !Number.isFinite(Number(v)) ? null : Number(v))),
  destino_latitud: z.union([z.number(), z.string(), z.null(), z.undefined()])
    .transform((v) => (v === "" || v === null || v === undefined || !Number.isFinite(Number(v)) ? null : Number(v))),
  destino_longitud: z.union([z.number(), z.string(), z.null(), z.undefined()])
    .transform((v) => (v === "" || v === null || v === undefined || !Number.isFinite(Number(v)) ? null : Number(v))),
  incluye: optionalLongText(),
  no_incluye: optionalLongText(),
  recomendaciones: optionalLongText(),
  politica_cancelacion: optionalLongText(),
}).superRefine((tour, context) => {
  if (tour.edad_minima != null && tour.edad_maxima != null && tour.edad_maxima < tour.edad_minima) {
    context.addIssue({ code: "custom", path: ["edad_maxima"], message: "La edad máxima debe ser igual o mayor que la edad mínima." });
  }
});

export const tourTypeSchema = z.object({
  nombre: shortTextSchema("Nombre categoría", 100),
  descripcion: optionalLongText(255),
  activo: z.boolean().default(true),
});

export const salidaSchema = z.object({
  id_tour: requiredBigIntSchema("Seleccione un tour."),
  id_guia: requiredBigIntSchema("Seleccione un guía.").optional().nullable(),
  fecha_salida: requiredDateSchema("Fecha de salida es obligatoria."),
  hora_salida: requiredString("Hora salida obligatoria.", 4),
  hora_finalizacion: optionalSelect(),
  cupo_maximo: positiveIntSchema("Cupo máximo es obligatorio."),
  estado: estadoSalidaSchema,
  observaciones: optionalLongText(),
});

export const grupoSchema = z.object({
  nombre: shortTextSchema("Nombre del grupo es obligatorio.", 100),
  descripcion: optionalLongText(),
  estado: estadoGrupoSchema,
});
