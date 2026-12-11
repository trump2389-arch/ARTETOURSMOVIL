-- ============================================================
-- Migración 0014: Estado EN_CURSO y trazabilidad operativa
-- para inicio y finalización de salidas por el Guía
-- (no destructiva, conserva todos los datos existentes)
-- ============================================================

SET search_path TO artetours, public;

-- 1. Agregar estado EN_CURSO al enum estado_salida si no existe
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_enum e
        JOIN pg_type t ON t.oid = e.enumtypid
        JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE n.nspname = 'artetours'
          AND t.typname = 'estado_salida'
          AND e.enumlabel = 'EN_CURSO'
    ) THEN
        ALTER TYPE artetours.estado_salida ADD VALUE 'EN_CURSO' AFTER 'COMPLETA';
    END IF;
END $$;

-- 2. Columnas de trazabilidad operativa en salidas_tour
ALTER TABLE artetours.salidas_tour
    ADD COLUMN IF NOT EXISTS iniciada_en TIMESTAMPTZ NULL,
    ADD COLUMN IF NOT EXISTS finalizada_en TIMESTAMPTZ NULL,
    ADD COLUMN IF NOT EXISTS iniciada_por BIGINT NULL,
    ADD COLUMN IF NOT EXISTS finalizada_por BIGINT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_schema = 'artetours'
          AND table_name = 'salidas_tour'
          AND constraint_name = 'fk_salidas_iniciada_por'
    ) THEN
        ALTER TABLE artetours.salidas_tour
            ADD CONSTRAINT fk_salidas_iniciada_por
            FOREIGN KEY (iniciada_por)
            REFERENCES artetours.usuarios(id_usuario)
            ON DELETE SET NULL;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_schema = 'artetours'
          AND table_name = 'salidas_tour'
          AND constraint_name = 'fk_salidas_finalizada_por'
    ) THEN
        ALTER TABLE artetours.salidas_tour
            ADD CONSTRAINT fk_salidas_finalizada_por
            FOREIGN KEY (finalizada_por)
            REFERENCES artetours.usuarios(id_usuario)
            ON DELETE SET NULL;
    END IF;
END $$;
