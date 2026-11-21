-- Amplía el catálogo de idiomas disponibles para los guías.
-- Es seguro ejecutarlo más de una vez: no duplica idiomas existentes.

INSERT INTO artetours.idiomas (nombre)
VALUES
  ('ESPAÑOL'),
  ('INGLÉS'),
  ('FRANCÉS'),
  ('PORTUGUÉS'),
  ('ALEMÁN'),
  ('CHINO MANDARÍN'),
  ('JAPONÉS'),
  ('COREANO'),
  ('RUSO'),
  ('ÁRABE'),
  ('NEERLANDÉS'),
  ('CATALÁN'),
  ('EUSKERA'),
  ('GALLEGO'),
  ('SUECO'),
  ('NORUEGO'),
  ('DANÉS'),
  ('FINÉS'),
  ('POLACO'),
  ('TURCO'),
  ('GRIEGO'),
  ('HEBREO'),
  ('HINDI'),
  ('RUMANO'),
  ('CHECO'),
  ('UCRANIANO'),
  ('INDONESIO'),
  ('TAILANDÉS'),
  ('VIETNAMITA'),
  ('ITALIANO')
ON CONFLICT (nombre) DO NOTHING;