-- =============================================================================
-- Migración: entidad `lineas_base_ficha` (datos iniciales pendientes de revisión)
-- Separada de informes_vocero, informes_transversal y juicios_evaluativos.
-- =============================================================================

CREATE TYPE "EstadoRevisionLineaBase" AS ENUM ('PENDIENTE_REVISION', 'REVISADO', 'DESCARTADO');

CREATE TABLE "lineas_base_ficha" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "ficha_id" UUID NOT NULL,
    "fuente" TEXT NOT NULL,
    "fila_excel" INTEGER NOT NULL,
    "fecha_corte" DATE,
    "programa_en_fuente" TEXT NOT NULL,
    "nivel_en_fuente" TEXT,
    "vocero_nombre_fuente" TEXT,
    "vocero_email_exacto" TEXT,
    "vocero_coincidencia" TEXT NOT NULL,
    "etapa_practica_nombre_fuente" TEXT,
    "etapa_practica_email_exacto" TEXT,
    "etapa_practica_coincidencia" TEXT NOT NULL,
    "matriculados" INTEGER,
    "retirados" INTEGER,
    "cancelados" INTEGER,
    "en_formacion" INTEGER,
    "en_proceso_cancelacion" INTEGER,
    "participando" INTEGER,
    "inicio_lectiva" DATE,
    "fin_lectiva" DATE,
    "fin_productiva" DATE,
    "fin_ficha" DATE,
    "alertas" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "requiere_revision" BOOLEAN NOT NULL DEFAULT true,
    "estado_revision" "EstadoRevisionLineaBase" NOT NULL DEFAULT 'PENDIENTE_REVISION',
    "observacion_revision" TEXT,
    "importado_por_id" UUID,
    "revisado_por_id" UUID,
    "revisado_en" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lineas_base_ficha_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "lineas_base_matriculados_nonneg" CHECK ("matriculados" IS NULL OR "matriculados" >= 0),
    CONSTRAINT "lineas_base_retirados_nonneg" CHECK ("retirados" IS NULL OR "retirados" >= 0),
    CONSTRAINT "lineas_base_cancelados_nonneg" CHECK ("cancelados" IS NULL OR "cancelados" >= 0),
    CONSTRAINT "lineas_base_en_formacion_nonneg" CHECK ("en_formacion" IS NULL OR "en_formacion" >= 0),
    CONSTRAINT "lineas_base_en_proceso_nonneg" CHECK ("en_proceso_cancelacion" IS NULL OR "en_proceso_cancelacion" >= 0),
    CONSTRAINT "lineas_base_participando_nonneg" CHECK ("participando" IS NULL OR "participando" >= 0)
);

CREATE UNIQUE INDEX "lineas_base_ficha_ficha_id_fuente_key" ON "lineas_base_ficha"("ficha_id", "fuente");
CREATE INDEX "lineas_base_ficha_estado_revision_idx" ON "lineas_base_ficha"("estado_revision");

ALTER TABLE "lineas_base_ficha"
  ADD CONSTRAINT "lineas_base_ficha_ficha_id_fkey"
  FOREIGN KEY ("ficha_id") REFERENCES "fichas"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "lineas_base_ficha"
  ADD CONSTRAINT "lineas_base_ficha_importado_por_id_fkey"
  FOREIGN KEY ("importado_por_id") REFERENCES "usuarios"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "lineas_base_ficha"
  ADD CONSTRAINT "lineas_base_ficha_revisado_por_id_fkey"
  FOREIGN KEY ("revisado_por_id") REFERENCES "usuarios"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
