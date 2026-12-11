-- 0011_single_role_per_user.sql
-- Garantiza que cada usuario tenga como máximo un único rol en artetours.usuario_roles
-- Sin eliminar usuarios ni información existente.

-- 1. Si en algún entorno existieran usuarios con múltiples roles, conservar únicamente un rol (el de menor id_rol).
DELETE FROM artetours.usuario_roles ur
USING (
    SELECT id_usuario, MIN(id_rol) AS keep_id_rol
    FROM artetours.usuario_roles
    GROUP BY id_usuario
    HAVING COUNT(*) > 1
) dup
WHERE ur.id_usuario = dup.id_usuario
  AND ur.id_rol <> dup.keep_id_rol;

-- 2. Agregar restricción única sobre id_usuario para impedir múltiples roles a nivel de base de datos.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint c
        JOIN pg_class t ON t.oid = c.conrelid
        JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = 'artetours'
          AND t.relname = 'usuario_roles'
          AND c.conname = 'uq_usuario_roles_single_role'
    ) THEN
        ALTER TABLE artetours.usuario_roles
            ADD CONSTRAINT uq_usuario_roles_single_role UNIQUE (id_usuario);
    END IF;
END $$;
