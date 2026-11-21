ALTER TABLE artetours.tours
  ADD COLUMN IF NOT EXISTS punto_encuentro_latitud NUMERIC(9,6),
  ADD COLUMN IF NOT EXISTS punto_encuentro_longitud NUMERIC(9,6),
  ADD COLUMN IF NOT EXISTS destino_latitud NUMERIC(9,6),
  ADD COLUMN IF NOT EXISTS destino_longitud NUMERIC(9,6);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_schema = 'artetours'
      AND table_name = 'tours'
      AND constraint_name = 'chk_tours_punto_encuentro_latitud'
  ) THEN
    ALTER TABLE artetours.tours
      ADD CONSTRAINT chk_tours_punto_encuentro_latitud
      CHECK (punto_encuentro_latitud IS NULL OR punto_encuentro_latitud BETWEEN -90 AND 90);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_schema = 'artetours'
      AND table_name = 'tours'
      AND constraint_name = 'chk_tours_punto_encuentro_longitud'
  ) THEN
    ALTER TABLE artetours.tours
      ADD CONSTRAINT chk_tours_punto_encuentro_longitud
      CHECK (punto_encuentro_longitud IS NULL OR punto_encuentro_longitud BETWEEN -180 AND 180);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_schema = 'artetours'
      AND table_name = 'tours'
      AND constraint_name = 'chk_tours_destino_latitud'
  ) THEN
    ALTER TABLE artetours.tours
      ADD CONSTRAINT chk_tours_destino_latitud
      CHECK (destino_latitud IS NULL OR destino_latitud BETWEEN -90 AND 90);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_schema = 'artetours'
      AND table_name = 'tours'
      AND constraint_name = 'chk_tours_destino_longitud'
  ) THEN
    ALTER TABLE artetours.tours
      ADD CONSTRAINT chk_tours_destino_longitud
      CHECK (destino_longitud IS NULL OR destino_longitud BETWEEN -180 AND 180);
  END IF;
END;
$$;