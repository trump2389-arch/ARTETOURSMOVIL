-- ============================================================
-- Migración 0015: Flujo de aprobación/rechazo de abonos con
-- comprobante de pago (no destructiva, conserva datos actuales)
-- ============================================================

SET search_path TO artetours, public;

ALTER TABLE artetours.abonos
    ADD COLUMN IF NOT EXISTS estado_aprobacion VARCHAR(20) NOT NULL DEFAULT 'APROBADO',
    ADD COLUMN IF NOT EXISTS motivo_rechazo TEXT NULL,
    ADD COLUMN IF NOT EXISTS revisado_por BIGINT NULL,
    ADD COLUMN IF NOT EXISTS fecha_revision TIMESTAMPTZ NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_schema = 'artetours'
          AND table_name = 'abonos'
          AND constraint_name = 'chk_abonos_estado_aprobacion'
    ) THEN
        ALTER TABLE artetours.abonos
            ADD CONSTRAINT chk_abonos_estado_aprobacion
            CHECK (estado_aprobacion IN ('PENDIENTE', 'APROBADO', 'RECHAZADO'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_schema = 'artetours'
          AND table_name = 'abonos'
          AND constraint_name = 'fk_abonos_revisado_por'
    ) THEN
        ALTER TABLE artetours.abonos
            ADD CONSTRAINT fk_abonos_revisado_por
            FOREIGN KEY (revisado_por)
            REFERENCES artetours.usuarios(id_usuario)
            ON DELETE SET NULL;
    END IF;
END $$;
