ALTER TABLE artetours.tours
  ADD COLUMN IF NOT EXISTS punto_encuentro_latitud NUMERIC(9,6),
  ADD COLUMN IF NOT EXISTS punto_encuentro_longitud NUMERIC(9,6),
  ADD COLUMN IF NOT EXISTS destino_latitud NUMERIC(9,6),
  ADD COLUMN IF NOT EXISTS destino_longitud NUMERIC(9,6),
  ADD COLUMN IF NOT EXISTS participantes_previstos INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS margen_ganancia_porcentaje NUMERIC(5,2) NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS modelo_precio VARCHAR(20) NOT NULL DEFAULT 'MANUAL',
  ADD COLUMN IF NOT EXISTS precio_manual NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS costo_estimado_por_persona NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS precio_recomendado NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS ganancia_estimada_por_persona NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS tipo_margen VARCHAR(20) NOT NULL DEFAULT 'RECARGO',
  ADD COLUMN IF NOT EXISTS medio_transporte VARCHAR(30) NOT NULL DEFAULT 'CAR',
  ADD COLUMN IF NOT EXISTS distancia_total_metros NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS tiempo_desplazamiento_minutos NUMERIC(10,2),
  ADD COLUMN IF NOT EXISTS tiempo_permanencia_minutos INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS ruta_geometria JSONB;
ALTER TABLE artetours.tours
  ADD COLUMN IF NOT EXISTS requiere_paradas BOOLEAN NOT NULL DEFAULT FALSE;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_tours_participantes_previstos') THEN
    ALTER TABLE artetours.tours ADD CONSTRAINT chk_tours_participantes_previstos
      CHECK (participantes_previstos > 0 AND (capacidad_maxima IS NULL OR participantes_previstos <= capacidad_maxima));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_tours_punto_encuentro_latitud') THEN
    ALTER TABLE artetours.tours ADD CONSTRAINT chk_tours_punto_encuentro_latitud
      CHECK (punto_encuentro_latitud IS NULL OR punto_encuentro_latitud BETWEEN -90 AND 90);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_tours_punto_encuentro_longitud') THEN
    ALTER TABLE artetours.tours ADD CONSTRAINT chk_tours_punto_encuentro_longitud
      CHECK (punto_encuentro_longitud IS NULL OR punto_encuentro_longitud BETWEEN -180 AND 180);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_tours_destino_latitud') THEN
    ALTER TABLE artetours.tours ADD CONSTRAINT chk_tours_destino_latitud
      CHECK (destino_latitud IS NULL OR destino_latitud BETWEEN -90 AND 90);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_tours_destino_longitud') THEN
    ALTER TABLE artetours.tours ADD CONSTRAINT chk_tours_destino_longitud
      CHECK (destino_longitud IS NULL OR destino_longitud BETWEEN -180 AND 180);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_tours_margen_porcentaje') THEN
    ALTER TABLE artetours.tours ADD CONSTRAINT chk_tours_margen_porcentaje
      CHECK (margen_ganancia_porcentaje BETWEEN 0 AND 95);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_tours_modelo_precio') THEN
    ALTER TABLE artetours.tours ADD CONSTRAINT chk_tours_modelo_precio
      CHECK (modelo_precio IN ('CALCULADO', 'MANUAL'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_tours_tipo_margen') THEN
    ALTER TABLE artetours.tours ADD CONSTRAINT chk_tours_tipo_margen
      CHECK (tipo_margen IN ('RECARGO', 'MARGEN_BRUTO'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_tours_medio_transporte') THEN
    ALTER TABLE artetours.tours ADD CONSTRAINT chk_tours_medio_transporte
      CHECK (medio_transporte IN ('WALKING', 'MOTORCYCLE', 'CAR', 'PUBLIC_TRANSIT'));
  END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS artetours.tour_paradas (
  id_parada BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_tour BIGINT NOT NULL REFERENCES artetours.tours(id_tour) ON DELETE CASCADE,
  nombre VARCHAR(150) NOT NULL,
  direccion VARCHAR(255) NOT NULL,
  latitud NUMERIC(9,6) NOT NULL CHECK (latitud BETWEEN -90 AND 90),
  longitud NUMERIC(9,6) NOT NULL CHECK (longitud BETWEEN -180 AND 180),
  orden INTEGER NOT NULL CHECK (orden > 0),
  tiempo_permanencia_minutos INTEGER NOT NULL DEFAULT 0 CHECK (tiempo_permanencia_minutos >= 0),
  entrada_gratuita BOOLEAN NOT NULL DEFAULT TRUE,
  costo_entrada_por_persona NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (costo_entrada_por_persona >= 0),
  descripcion TEXT,
  CONSTRAINT uq_tour_paradas_orden UNIQUE (id_tour, orden),
  CONSTRAINT chk_tour_parada_entrada_gratuita CHECK (NOT entrada_gratuita OR costo_entrada_por_persona = 0)
);

CREATE TABLE IF NOT EXISTS artetours.tour_costos (
  id_costo BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_tour BIGINT NOT NULL REFERENCES artetours.tours(id_tour) ON DELETE CASCADE,
  tipo_costo VARCHAR(30) NOT NULL CHECK (tipo_costo IN ('ACTIVIDAD', 'ALIMENTACION', 'OTRO', 'TRANSPORTE', 'COMBUSTIBLE', 'PEAJES', 'PARQUEADERO', 'GUIA', 'OPERATIVO')),
  descripcion VARCHAR(255) NOT NULL,
  valor NUMERIC(12,2) NOT NULL CHECK (valor >= 0),
  clasificacion VARCHAR(20) NOT NULL CHECK (clasificacion IN ('GENERAL', 'POR_PERSONA'))
);

CREATE INDEX IF NOT EXISTS idx_tour_paradas_tour_orden ON artetours.tour_paradas(id_tour, orden);
CREATE INDEX IF NOT EXISTS idx_tour_costos_tour ON artetours.tour_costos(id_tour);

ALTER TABLE artetours.tour_paradas ENABLE ROW LEVEL SECURITY;
ALTER TABLE artetours.tour_costos ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'artetours' AND tablename = 'tour_paradas' AND policyname = 'tour_paradas_api_service_role') THEN
    CREATE POLICY tour_paradas_api_service_role ON artetours.tour_paradas
      FOR ALL TO service_role USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'artetours' AND tablename = 'tour_costos' AND policyname = 'tour_costos_api_service_role') THEN
    CREATE POLICY tour_costos_api_service_role ON artetours.tour_costos
      FOR ALL TO service_role USING (true) WITH CHECK (true);
  END IF;
END;
$$;
GRANT ALL PRIVILEGES ON artetours.tour_paradas, artetours.tour_costos TO service_role;
GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA artetours TO service_role;
NOTIFY pgrst, 'reload schema';