CREATE TABLE IF NOT EXISTS artetours.comprobantes_abono (
    id_abono BIGINT PRIMARY KEY
        REFERENCES artetours.abonos(id_abono)
        ON DELETE CASCADE,
    mime_type VARCHAR(32) NOT NULL
        CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
    contenido BYTEA NOT NULL
        CHECK (octet_length(contenido) <= 5242880),
    fecha_subida TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
