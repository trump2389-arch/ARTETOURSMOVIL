ALTER TABLE artetours.tours
  ADD COLUMN IF NOT EXISTS regreso_salida BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS minimo_participantes INTEGER NOT NULL DEFAULT 1;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_tours_minimo_participantes') THEN
    ALTER TABLE artetours.tours ADD CONSTRAINT chk_tours_minimo_participantes
      CHECK (minimo_participantes > 0 AND (capacidad_maxima IS NULL OR minimo_participantes <= capacidad_maxima));
  END IF;
END;
$$;

ALTER TABLE artetours.tour_costos
  ADD COLUMN IF NOT EXISTS aplica BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS condicion VARCHAR(255);

NOTIFY pgrst, 'reload schema';