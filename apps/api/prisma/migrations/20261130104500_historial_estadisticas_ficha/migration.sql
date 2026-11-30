-- =============================================================================
-- Migración: tabla `historial_estadisticas_ficha` (append-only)
-- Guarda cada actualización de los 6 contadores de la ficha con su fecha
-- para reportes y gráficas de evolución sin necesidad de crear periodos mensuales.
-- =============================================================================

CREATE TYPE "OrigenEstadisticaFicha" AS ENUM (
    'IMPORTACION_INICIAL',
    'REGISTRO_INSTRUCTOR',
    'ACTUALIZACION_INSTRUCTOR',
    'REVISION_COORDINACION'
);

CREATE TABLE "historial_estadisticas_ficha" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "ficha_id" UUID NOT NULL,
    "periodo_id" UUID,
    "linea_base_id" UUID,
    "origen" "OrigenEstadisticaFicha" NOT NULL,
    "fecha_corte" DATE,
    "matriculados" INTEGER,
    "retirados" INTEGER,
    "cancelados" INTEGER,
    "en_formacion" INTEGER,
    "en_proceso_cancelacion" INTEGER,
    "participando" INTEGER,
    "observacion" TEXT,
    "registrado_por_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "historial_estadisticas_ficha_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "historial_est_matriculados_nonneg" CHECK ("matriculados" IS NULL OR "matriculados" >= 0),
    CONSTRAINT "historial_est_retirados_nonneg" CHECK ("retirados" IS NULL OR "retirados" >= 0),
    CONSTRAINT "historial_est_cancelados_nonneg" CHECK ("cancelados" IS NULL OR "cancelados" >= 0),
    CONSTRAINT "historial_est_en_formacion_nonneg" CHECK ("en_formacion" IS NULL OR "en_formacion" >= 0),
    CONSTRAINT "historial_est_en_proceso_nonneg" CHECK ("en_proceso_cancelacion" IS NULL OR "en_proceso_cancelacion" >= 0),
    CONSTRAINT "historial_est_participando_nonneg" CHECK ("participando" IS NULL OR "participando" >= 0)
);

CREATE INDEX "historial_estadisticas_ficha_ficha_id_created_at_idx"
  ON "historial_estadisticas_ficha"("ficha_id", "created_at");
CREATE INDEX "historial_estadisticas_ficha_periodo_id_ficha_id_idx"
  ON "historial_estadisticas_ficha"("periodo_id", "ficha_id");
CREATE INDEX "historial_estadisticas_ficha_created_at_idx"
  ON "historial_estadisticas_ficha"("created_at");

ALTER TABLE "historial_estadisticas_ficha"
  ADD CONSTRAINT "historial_estadisticas_ficha_ficha_id_fkey"
  FOREIGN KEY ("ficha_id") REFERENCES "fichas"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "historial_estadisticas_ficha"
  ADD CONSTRAINT "historial_estadisticas_ficha_periodo_id_fkey"
  FOREIGN KEY ("periodo_id") REFERENCES "periodos_reporte"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "historial_estadisticas_ficha"
  ADD CONSTRAINT "historial_estadisticas_ficha_linea_base_id_fkey"
  FOREIGN KEY ("linea_base_id") REFERENCES "lineas_base_ficha"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "historial_estadisticas_ficha"
  ADD CONSTRAINT "historial_estadisticas_ficha_registrado_por_id_fkey"
  FOREIGN KEY ("registrado_por_id") REFERENCES "usuarios"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- Sembrar punto inicial del historial con las líneas base ya existentes
INSERT INTO "historial_estadisticas_ficha" (
    "ficha_id",
    "linea_base_id",
    "origen",
    "fecha_corte",
    "matriculados",
    "retirados",
    "cancelados",
    "en_formacion",
    "en_proceso_cancelacion",
    "participando",
    "observacion",
    "registrado_por_id",
    "created_at"
)
SELECT
    lb."ficha_id",
    lb."id",
    CASE
        WHEN lb."fuente" = 'REGISTRO_INSTRUCTOR' THEN 'REGISTRO_INSTRUCTOR'::"OrigenEstadisticaFicha"
        ELSE 'IMPORTACION_INICIAL'::"OrigenEstadisticaFicha"
    END,
    lb."fecha_corte",
    lb."matriculados",
    lb."retirados",
    lb."cancelados",
    lb."en_formacion",
    lb."en_proceso_cancelacion",
    lb."participando",
    lb."observacion_revision",
    COALESCE(lb."revisado_por_id", lb."importado_por_id"),
    COALESCE(lb."updated_at", lb."created_at")
FROM "lineas_base_ficha" lb;
