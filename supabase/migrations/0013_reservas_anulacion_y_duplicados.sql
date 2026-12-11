-- ============================================================
-- Migración 0013: Anulación de reservas con trazabilidad y
-- prevención de reservas duplicadas (sin borrar datos existentes)
-- ============================================================

SET search_path TO artetours, public;

-- 1. Registrar quién realizó la anulación de una reserva
ALTER TABLE artetours.reservas
    ADD COLUMN IF NOT EXISTS anulada_por BIGINT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.table_constraints
        WHERE constraint_schema = 'artetours'
          AND table_name = 'reservas'
          AND constraint_name = 'fk_reservas_anulada_por'
    ) THEN
        ALTER TABLE artetours.reservas
            ADD CONSTRAINT fk_reservas_anulada_por
            FOREIGN KEY (anulada_por)
            REFERENCES artetours.usuarios(id_usuario)
            ON DELETE SET NULL;
    END IF;
END $$;

-- 2. Evitar reservas activas duplicadas para el mismo turista y salida
--    (solo se crea si no existen duplicados previos que lo impidan;
--     las reservas CANCELADAS no bloquean una nueva reserva)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_indexes
        WHERE schemaname = 'artetours'
          AND indexname = 'uq_reservas_activas_turista_salida'
    ) AND NOT EXISTS (
        SELECT id_turista, id_salida
        FROM artetours.reservas
        WHERE estado <> 'CANCELADA'
        GROUP BY id_turista, id_salida
        HAVING COUNT(*) > 1
    ) THEN
        CREATE UNIQUE INDEX uq_reservas_activas_turista_salida
            ON artetours.reservas (id_turista, id_salida)
            WHERE estado <> 'CANCELADA';
    END IF;
END $$;
