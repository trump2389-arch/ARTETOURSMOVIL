-- Migración 0010: RBAC, Auditoría de Seguridad, Aprobación de Guías y Operaciones de Salidas

CREATE TABLE IF NOT EXISTS artetours.auditoria (
    id_auditoria BIGSERIAL PRIMARY KEY,
    id_usuario BIGINT REFERENCES artetours.usuarios(id_usuario) ON DELETE SET NULL,
    rol_usuario VARCHAR(50),
    accion VARCHAR(120) NOT NULL,
    entidad VARCHAR(80) NOT NULL,
    id_entidad VARCHAR(80),
    detalle JSONB DEFAULT '{}'::jsonb,
    fecha_evento TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auditoria_usuario ON artetours.auditoria(id_usuario);
CREATE INDEX IF NOT EXISTS idx_auditoria_entidad ON artetours.auditoria(entidad, fecha_evento DESC);

ALTER TABLE artetours.guias
    ADD COLUMN IF NOT EXISTS estado_aprobacion VARCHAR(30) NOT NULL DEFAULT 'APROBADO';

ALTER TABLE artetours.reserva_participantes
    ADD COLUMN IF NOT EXISTS asistio BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS novedad_participante TEXT;

CREATE TABLE IF NOT EXISTS artetours.salida_novedades (
    id_novedad BIGSERIAL PRIMARY KEY,
    id_salida BIGINT NOT NULL REFERENCES artetours.salidas_tour(id_salida) ON DELETE CASCADE,
    id_guia BIGINT REFERENCES artetours.usuarios(id_usuario) ON DELETE SET NULL,
    tipo VARCHAR(60) NOT NULL DEFAULT 'GENERAL',
    descripcion TEXT NOT NULL,
    fecha_reporte TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_salida_novedades_salida ON artetours.salida_novedades(id_salida, fecha_reporte DESC);
