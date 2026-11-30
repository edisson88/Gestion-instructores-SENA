-- =============================================================================
-- Migración: tabla catálogo `roles` (SISTEMA y FICHA)
-- Preserva datos existentes (COORDINACION -> COORDINADOR, INSTRUCTOR -> INSTRUCTOR,
-- VOCERO -> VOCERO, TRANSVERSAL -> TRANSVERSAL).
-- =============================================================================

-- 1. Crear enum AmbitoRol y tabla roles
CREATE TYPE "AmbitoRol" AS ENUM ('SISTEMA', 'FICHA');

CREATE TABLE "roles" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "ambito" "AmbitoRol" NOT NULL,
    "descripcion" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "roles_codigo_key" ON "roles"("codigo");
CREATE INDEX "roles_ambito_activo_idx" ON "roles"("ambito", "activo");

-- 2. Poblar catálogo inicial de roles SENA
INSERT INTO "roles" ("codigo", "nombre", "ambito", "descripcion") VALUES
  ('ADMIN', 'Administrador', 'SISTEMA', 'Administración técnica y total de la plataforma.'),
  ('COORDINADOR', 'Coordinador Académico', 'SISTEMA', 'Gestiona instructores, solicitudes, asignaciones y revisión de soportes.'),
  ('INSTRUCTOR', 'Instructor', 'SISTEMA', 'Acceso base de instructor sobre sus fichas asignadas.'),
  ('VOCERO', 'Vocero', 'FICHA', 'Instructor vocero responsable de la ficha en el periodo.'),
  ('TRANSVERSAL', 'Transversal', 'FICHA', 'Instructor de competencias transversales en la ficha.'),
  ('COMPLEMENTARIO', 'Complementario', 'FICHA', 'Instructor de formación complementaria en la ficha.'),
  ('ETAPA_PRODUCTIVA', 'Etapa Productiva', 'FICHA', 'Instructor de seguimiento a etapa productiva en la ficha.');

-- 3. Migrar usuarios.rol_sistema -> usuarios.rol_sistema_id
ALTER TABLE "usuarios" ADD COLUMN "rol_sistema_id" UUID;

UPDATE "usuarios" u
SET "rol_sistema_id" = r."id"
FROM "roles" r
WHERE r."ambito" = 'SISTEMA'
  AND r."codigo" = CASE
    WHEN u."rol_sistema"::text = 'COORDINACION' THEN 'COORDINADOR'
    ELSE u."rol_sistema"::text
  END;

ALTER TABLE "usuarios" ALTER COLUMN "rol_sistema_id" SET NOT NULL;

DROP INDEX "usuarios_rol_sistema_estado_idx";
ALTER TABLE "usuarios" DROP COLUMN "rol_sistema";

CREATE INDEX "usuarios_rol_sistema_id_estado_idx" ON "usuarios"("rol_sistema_id", "estado");
ALTER TABLE "usuarios"
  ADD CONSTRAINT "usuarios_rol_sistema_id_fkey"
  FOREIGN KEY ("rol_sistema_id") REFERENCES "roles"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

-- 4. Migrar asignaciones_ficha.rol -> asignaciones_ficha.rol_id
ALTER TABLE "asignaciones_ficha" ADD COLUMN "rol_id" UUID;

UPDATE "asignaciones_ficha" a
SET "rol_id" = r."id"
FROM "roles" r
WHERE r."ambito" = 'FICHA'
  AND r."codigo" = a."rol"::text;

ALTER TABLE "asignaciones_ficha" ALTER COLUMN "rol_id" SET NOT NULL;

DROP INDEX "asignaciones_ficha_usuario_id_ficha_id_periodo_id_rol_key";
DROP INDEX "asignaciones_ficha_ficha_id_periodo_id_rol_activa_idx";
ALTER TABLE "asignaciones_ficha" DROP COLUMN "rol";

CREATE UNIQUE INDEX "asignaciones_ficha_usuario_id_ficha_id_periodo_id_rol_id_key"
  ON "asignaciones_ficha"("usuario_id", "ficha_id", "periodo_id", "rol_id");
CREATE INDEX "asignaciones_ficha_ficha_id_periodo_id_rol_id_activa_idx"
  ON "asignaciones_ficha"("ficha_id", "periodo_id", "rol_id", "activa");
ALTER TABLE "asignaciones_ficha"
  ADD CONSTRAINT "asignaciones_ficha_rol_id_fkey"
  FOREIGN KEY ("rol_id") REFERENCES "roles"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

-- 5. Eliminar enums antiguos
DROP TYPE "RolSistema";
DROP TYPE "RolAsignacion";
