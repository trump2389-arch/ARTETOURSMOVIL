-- Permite que la API de servidor acceda al esquema artetours mediante
-- SUPABASE_SERVICE_ROLE_KEY. No otorgar esta clave ni estos permisos al frontend.

GRANT USAGE ON SCHEMA artetours TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA artetours TO service_role;
GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA artetours TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA artetours TO service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA artetours
  GRANT ALL PRIVILEGES ON TABLES TO service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA artetours
  GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA artetours
  GRANT EXECUTE ON FUNCTIONS TO service_role;