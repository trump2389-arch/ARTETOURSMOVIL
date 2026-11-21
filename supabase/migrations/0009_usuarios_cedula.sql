-- Cédula del usuario (solo dígitos, única cuando está presente)
ALTER TABLE artetours.usuarios
    ADD COLUMN IF NOT EXISTS cedula VARCHAR(20);

ALTER TABLE artetours.usuarios
    DROP CONSTRAINT IF EXISTS ck_usuarios_cedula_numerica;
ALTER TABLE artetours.usuarios
    ADD CONSTRAINT ck_usuarios_cedula_numerica CHECK (cedula IS NULL OR cedula ~ '^[0-9]{5,20}$');

CREATE UNIQUE INDEX IF NOT EXISTS uq_usuarios_cedula
    ON artetours.usuarios (cedula) WHERE cedula IS NOT NULL;
