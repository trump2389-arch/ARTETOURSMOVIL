-- 0012_password_reset_tokens.sql
-- Crea tabla para gestionar tokens de recuperación de contraseña con expiración y un solo uso.
-- No borra ni modifica datos existentes.

CREATE TABLE IF NOT EXISTS artetours.password_reset_tokens (
    id_token BIGSERIAL PRIMARY KEY,
    id_usuario BIGINT NOT NULL REFERENCES artetours.usuarios(id_usuario) ON DELETE CASCADE,
    token_hash VARCHAR(64) NOT NULL UNIQUE,
    expira_en TIMESTAMPTZ NOT NULL,
    usado BOOLEAN NOT NULL DEFAULT FALSE,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    usado_en TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_usuario
    ON artetours.password_reset_tokens (id_usuario, usado);

CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_expira
    ON artetours.password_reset_tokens (expira_en);
