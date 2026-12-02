-- =============================================================================
-- Migración: campos específicos para Informe Complementaria en `informes_transversal`
-- (cantidad_inscritos, cantidad_certificados, cantidad_cancelados, todos >= 0)
-- =============================================================================

ALTER TABLE "informes_transversal"
  ADD COLUMN "cantidad_inscritos" INTEGER,
  ADD COLUMN "cantidad_certificados" INTEGER,
  ADD COLUMN "cantidad_cancelados" INTEGER;

ALTER TABLE "informes_transversal"
  ADD CONSTRAINT "informes_transversal_inscritos_nonneg"
    CHECK ("cantidad_inscritos" IS NULL OR "cantidad_inscritos" >= 0),
  ADD CONSTRAINT "informes_transversal_certificados_nonneg"
    CHECK ("cantidad_certificados" IS NULL OR "cantidad_certificados" >= 0),
  ADD CONSTRAINT "informes_transversal_cancelados_nonneg"
    CHECK ("cantidad_cancelados" IS NULL OR "cantidad_cancelados" >= 0);
