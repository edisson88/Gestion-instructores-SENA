-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "RolSistema" AS ENUM ('COORDINACION', 'INSTRUCTOR');

-- CreateEnum
CREATE TYPE "RolAsignacion" AS ENUM ('VOCERO', 'TRANSVERSAL');

-- CreateEnum
CREATE TYPE "EstadoUsuario" AS ENUM ('ACTIVO', 'INACTIVO');

-- CreateEnum
CREATE TYPE "TipoDocumento" AS ENUM ('CC', 'CE', 'TI', 'PPT', 'PASAPORTE', 'OTRO');

-- CreateEnum
CREATE TYPE "EstadoSolicitud" AS ENUM ('PENDIENTE', 'APROBADA', 'RECHAZADA');

-- CreateEnum
CREATE TYPE "EstadoPeriodo" AS ENUM ('ABIERTO', 'CERRADO');

-- CreateEnum
CREATE TYPE "EstadoFicha" AS ENUM ('ACTIVA', 'INACTIVA');

-- CreateEnum
CREATE TYPE "EstadoInforme" AS ENUM ('BORRADOR', 'ENVIADO');

-- CreateEnum
CREATE TYPE "EstadoSoporte" AS ENUM ('PENDIENTE', 'VERIFICADO', 'DEVUELTO');

-- CreateEnum
CREATE TYPE "TipoSoporte" AS ENUM ('REPORTE_JUICIOS_SOFIA', 'REGISTRO_VOCERO', 'REPORTE_CANCELACION', 'CONDICIONAMIENTO', 'ANALISIS_VOCERO', 'REGISTRO_TRANSVERSAL', 'EVIDENCIA_PENDIENTE', 'ANALISIS_TRANSVERSAL', 'OTRO');

-- CreateTable
CREATE TABLE "usuarios" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "nombre_completo" TEXT NOT NULL,
    "password_hash" TEXT,
    "rol_sistema" "RolSistema" NOT NULL DEFAULT 'INSTRUCTOR',
    "estado" "EstadoUsuario" NOT NULL DEFAULT 'ACTIVO',
    "debe_cambiar_password" BOOLEAN NOT NULL DEFAULT true,
    "ultimo_acceso" TIMESTAMP(3),
    "creado_por_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "usuarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "perfiles_instructor" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "tipo_documento" "TipoDocumento" NOT NULL,
    "numero_documento" TEXT NOT NULL,
    "telefono" TEXT,
    "area_formacion" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "perfiles_instructor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "solicitudes_registro" (
    "id" UUID NOT NULL,
    "nombre_completo" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "tipo_documento" "TipoDocumento" NOT NULL,
    "numero_documento" TEXT NOT NULL,
    "telefono" TEXT,
    "area_formacion" TEXT,
    "fichas_declaradas" TEXT,
    "mensaje" TEXT,
    "estado" "EstadoSolicitud" NOT NULL DEFAULT 'PENDIENTE',
    "revisada_por_id" UUID,
    "revisada_en" TIMESTAMP(3),
    "observacion_revision" TEXT,
    "usuario_creado_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "solicitudes_registro_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sesiones" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expira_en" TIMESTAMP(3) NOT NULL,
    "revocada_en" TIMESTAMP(3),
    "ultimo_uso" TIMESTAMP(3),
    "ip" TEXT,
    "user_agent" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sesiones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "periodos_reporte" (
    "id" UUID NOT NULL,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "fecha_inicio" DATE NOT NULL,
    "fecha_fin" DATE NOT NULL,
    "estado" "EstadoPeriodo" NOT NULL DEFAULT 'ABIERTO',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "periodos_reporte_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fichas" (
    "id" UUID NOT NULL,
    "numero" TEXT NOT NULL,
    "programa_formacion" TEXT NOT NULL,
    "nivel_formacion" TEXT,
    "jornada" TEXT,
    "sede" TEXT,
    "estado" "EstadoFicha" NOT NULL DEFAULT 'ACTIVA',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fichas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "asignaciones_ficha" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "ficha_id" UUID NOT NULL,
    "periodo_id" UUID NOT NULL,
    "rol" "RolAsignacion" NOT NULL,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "asignada_por_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "asignaciones_ficha_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "informes_vocero" (
    "id" UUID NOT NULL,
    "ficha_id" UUID NOT NULL,
    "periodo_id" UUID NOT NULL,
    "cantidad_aprendices" INTEGER,
    "cantidad_activos" INTEGER,
    "observaciones_generales" TEXT,
    "estado" "EstadoInforme" NOT NULL DEFAULT 'BORRADOR',
    "enviado_en" TIMESTAMP(3),
    "registrado_por_id" UUID,
    "actualizado_por_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "informes_vocero_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reportes_cancelacion" (
    "id" UUID NOT NULL,
    "informe_vocero_id" UUID NOT NULL,
    "tipo_documento_aprendiz" "TipoDocumento" NOT NULL,
    "numero_documento_aprendiz" TEXT NOT NULL,
    "nombre_aprendiz" TEXT NOT NULL,
    "motivo" TEXT NOT NULL,
    "fecha_reporte" DATE,
    "observaciones" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reportes_cancelacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "condicionamientos_pendientes" (
    "id" UUID NOT NULL,
    "informe_vocero_id" UUID NOT NULL,
    "tipo_documento_aprendiz" "TipoDocumento" NOT NULL,
    "numero_documento_aprendiz" TEXT NOT NULL,
    "nombre_aprendiz" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "fecha_condicionamiento" DATE,
    "observaciones" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "condicionamientos_pendientes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "analisis_vocero" (
    "id" UUID NOT NULL,
    "informe_vocero_id" UUID NOT NULL,
    "fortalezas" TEXT,
    "dificultades" TEXT,
    "acciones" TEXT,
    "analisis_general" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "analisis_vocero_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "informes_transversal" (
    "id" UUID NOT NULL,
    "ficha_id" UUID NOT NULL,
    "periodo_id" UUID NOT NULL,
    "instructor_id" UUID NOT NULL,
    "cantidad_aprendices" INTEGER,
    "observaciones" TEXT,
    "competencias" TEXT,
    "estado" "EstadoInforme" NOT NULL DEFAULT 'BORRADOR',
    "enviado_en" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "informes_transversal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "aprendices_pendientes_evidencia" (
    "id" UUID NOT NULL,
    "informe_transversal_id" UUID NOT NULL,
    "tipo_documento_aprendiz" "TipoDocumento" NOT NULL,
    "numero_documento_aprendiz" TEXT NOT NULL,
    "nombre_aprendiz" TEXT NOT NULL,
    "evidencias_pendientes" TEXT NOT NULL,
    "observaciones" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "aprendices_pendientes_evidencia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "analisis_transversal" (
    "id" UUID NOT NULL,
    "periodo_id" UUID NOT NULL,
    "instructor_id" UUID NOT NULL,
    "analisis_general" TEXT,
    "dificultades" TEXT,
    "recomendaciones" TEXT,
    "estado" "EstadoInforme" NOT NULL DEFAULT 'BORRADOR',
    "enviado_en" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "analisis_transversal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "juicios_evaluativos" (
    "id" UUID NOT NULL,
    "ficha_id" UUID NOT NULL,
    "periodo_id" UUID NOT NULL,
    "fecha_corte" DATE,
    "cantidad_evaluados" INTEGER,
    "cantidad_juicios_completos" INTEGER,
    "cantidad_juicios_pendientes" INTEGER,
    "observaciones" TEXT,
    "estado" "EstadoInforme" NOT NULL DEFAULT 'BORRADOR',
    "enviado_en" TIMESTAMP(3),
    "registrado_por_id" UUID,
    "actualizado_por_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "juicios_evaluativos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vinculos_soporte" (
    "id" UUID NOT NULL,
    "url" TEXT NOT NULL,
    "tipo_soporte" "TipoSoporte" NOT NULL,
    "descripcion" TEXT,
    "periodo_id" UUID NOT NULL,
    "ficha_id" UUID,
    "juicio_evaluativo_id" UUID,
    "informe_vocero_id" UUID,
    "informe_transversal_id" UUID,
    "analisis_transversal_id" UUID,
    "vigente" BOOLEAN NOT NULL DEFAULT true,
    "estado" "EstadoSoporte" NOT NULL DEFAULT 'PENDIENTE',
    "registrado_por_id" UUID NOT NULL,
    "revisado_por_id" UUID,
    "revisado_en" TIMESTAMP(3),
    "observacion_revision" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vinculos_soporte_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_email_key" ON "usuarios"("email");

-- CreateIndex
CREATE INDEX "usuarios_rol_sistema_estado_idx" ON "usuarios"("rol_sistema", "estado");

-- CreateIndex
CREATE UNIQUE INDEX "perfiles_instructor_usuario_id_key" ON "perfiles_instructor"("usuario_id");

-- CreateIndex
CREATE INDEX "perfiles_instructor_numero_documento_idx" ON "perfiles_instructor"("numero_documento");

-- CreateIndex
CREATE UNIQUE INDEX "perfiles_instructor_tipo_documento_numero_documento_key" ON "perfiles_instructor"("tipo_documento", "numero_documento");

-- CreateIndex
CREATE UNIQUE INDEX "solicitudes_registro_usuario_creado_id_key" ON "solicitudes_registro"("usuario_creado_id");

-- CreateIndex
CREATE INDEX "solicitudes_registro_estado_created_at_idx" ON "solicitudes_registro"("estado", "created_at");

-- CreateIndex
CREATE INDEX "solicitudes_registro_email_idx" ON "solicitudes_registro"("email");

-- CreateIndex
CREATE INDEX "solicitudes_registro_tipo_documento_numero_documento_idx" ON "solicitudes_registro"("tipo_documento", "numero_documento");

-- CreateIndex
CREATE UNIQUE INDEX "sesiones_token_hash_key" ON "sesiones"("token_hash");

-- CreateIndex
CREATE INDEX "sesiones_usuario_id_idx" ON "sesiones"("usuario_id");

-- CreateIndex
CREATE INDEX "sesiones_expira_en_idx" ON "sesiones"("expira_en");

-- CreateIndex
CREATE UNIQUE INDEX "periodos_reporte_codigo_key" ON "periodos_reporte"("codigo");

-- CreateIndex
CREATE INDEX "periodos_reporte_estado_idx" ON "periodos_reporte"("estado");

-- CreateIndex
CREATE UNIQUE INDEX "fichas_numero_key" ON "fichas"("numero");

-- CreateIndex
CREATE INDEX "fichas_estado_idx" ON "fichas"("estado");

-- CreateIndex
CREATE INDEX "asignaciones_ficha_ficha_id_periodo_id_rol_activa_idx" ON "asignaciones_ficha"("ficha_id", "periodo_id", "rol", "activa");

-- CreateIndex
CREATE INDEX "asignaciones_ficha_usuario_id_periodo_id_activa_idx" ON "asignaciones_ficha"("usuario_id", "periodo_id", "activa");

-- CreateIndex
CREATE UNIQUE INDEX "asignaciones_ficha_usuario_id_ficha_id_periodo_id_rol_key" ON "asignaciones_ficha"("usuario_id", "ficha_id", "periodo_id", "rol");

-- CreateIndex
CREATE INDEX "informes_vocero_periodo_id_estado_idx" ON "informes_vocero"("periodo_id", "estado");

-- CreateIndex
CREATE UNIQUE INDEX "informes_vocero_ficha_id_periodo_id_key" ON "informes_vocero"("ficha_id", "periodo_id");

-- CreateIndex
CREATE INDEX "reportes_cancelacion_numero_documento_aprendiz_idx" ON "reportes_cancelacion"("numero_documento_aprendiz");

-- CreateIndex
CREATE UNIQUE INDEX "reportes_cancelacion_informe_vocero_id_tipo_documento_apren_key" ON "reportes_cancelacion"("informe_vocero_id", "tipo_documento_aprendiz", "numero_documento_aprendiz");

-- CreateIndex
CREATE INDEX "condicionamientos_pendientes_numero_documento_aprendiz_idx" ON "condicionamientos_pendientes"("numero_documento_aprendiz");

-- CreateIndex
CREATE UNIQUE INDEX "condicionamientos_pendientes_informe_vocero_id_tipo_documen_key" ON "condicionamientos_pendientes"("informe_vocero_id", "tipo_documento_aprendiz", "numero_documento_aprendiz");

-- CreateIndex
CREATE UNIQUE INDEX "analisis_vocero_informe_vocero_id_key" ON "analisis_vocero"("informe_vocero_id");

-- CreateIndex
CREATE INDEX "informes_transversal_periodo_id_estado_idx" ON "informes_transversal"("periodo_id", "estado");

-- CreateIndex
CREATE INDEX "informes_transversal_instructor_id_periodo_id_idx" ON "informes_transversal"("instructor_id", "periodo_id");

-- CreateIndex
CREATE UNIQUE INDEX "informes_transversal_ficha_id_periodo_id_instructor_id_key" ON "informes_transversal"("ficha_id", "periodo_id", "instructor_id");

-- CreateIndex
CREATE INDEX "aprendices_pendientes_evidencia_numero_documento_aprendiz_idx" ON "aprendices_pendientes_evidencia"("numero_documento_aprendiz");

-- CreateIndex
CREATE UNIQUE INDEX "aprendices_pendientes_evidencia_informe_transversal_id_tipo_key" ON "aprendices_pendientes_evidencia"("informe_transversal_id", "tipo_documento_aprendiz", "numero_documento_aprendiz");

-- CreateIndex
CREATE UNIQUE INDEX "analisis_transversal_periodo_id_instructor_id_key" ON "analisis_transversal"("periodo_id", "instructor_id");

-- CreateIndex
CREATE INDEX "juicios_evaluativos_periodo_id_estado_idx" ON "juicios_evaluativos"("periodo_id", "estado");

-- CreateIndex
CREATE UNIQUE INDEX "juicios_evaluativos_ficha_id_periodo_id_key" ON "juicios_evaluativos"("ficha_id", "periodo_id");

-- CreateIndex
CREATE INDEX "vinculos_soporte_periodo_id_ficha_id_idx" ON "vinculos_soporte"("periodo_id", "ficha_id");

-- CreateIndex
CREATE INDEX "vinculos_soporte_estado_vigente_idx" ON "vinculos_soporte"("estado", "vigente");

-- CreateIndex
CREATE INDEX "vinculos_soporte_juicio_evaluativo_id_vigente_idx" ON "vinculos_soporte"("juicio_evaluativo_id", "vigente");

-- CreateIndex
CREATE INDEX "vinculos_soporte_informe_vocero_id_idx" ON "vinculos_soporte"("informe_vocero_id");

-- CreateIndex
CREATE INDEX "vinculos_soporte_informe_transversal_id_idx" ON "vinculos_soporte"("informe_transversal_id");

-- CreateIndex
CREATE INDEX "vinculos_soporte_analisis_transversal_id_idx" ON "vinculos_soporte"("analisis_transversal_id");

-- AddForeignKey
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_creado_por_id_fkey" FOREIGN KEY ("creado_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "perfiles_instructor" ADD CONSTRAINT "perfiles_instructor_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "solicitudes_registro" ADD CONSTRAINT "solicitudes_registro_revisada_por_id_fkey" FOREIGN KEY ("revisada_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "solicitudes_registro" ADD CONSTRAINT "solicitudes_registro_usuario_creado_id_fkey" FOREIGN KEY ("usuario_creado_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sesiones" ADD CONSTRAINT "sesiones_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asignaciones_ficha" ADD CONSTRAINT "asignaciones_ficha_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asignaciones_ficha" ADD CONSTRAINT "asignaciones_ficha_asignada_por_id_fkey" FOREIGN KEY ("asignada_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asignaciones_ficha" ADD CONSTRAINT "asignaciones_ficha_ficha_id_fkey" FOREIGN KEY ("ficha_id") REFERENCES "fichas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asignaciones_ficha" ADD CONSTRAINT "asignaciones_ficha_periodo_id_fkey" FOREIGN KEY ("periodo_id") REFERENCES "periodos_reporte"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "informes_vocero" ADD CONSTRAINT "informes_vocero_ficha_id_fkey" FOREIGN KEY ("ficha_id") REFERENCES "fichas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "informes_vocero" ADD CONSTRAINT "informes_vocero_periodo_id_fkey" FOREIGN KEY ("periodo_id") REFERENCES "periodos_reporte"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "informes_vocero" ADD CONSTRAINT "informes_vocero_registrado_por_id_fkey" FOREIGN KEY ("registrado_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "informes_vocero" ADD CONSTRAINT "informes_vocero_actualizado_por_id_fkey" FOREIGN KEY ("actualizado_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reportes_cancelacion" ADD CONSTRAINT "reportes_cancelacion_informe_vocero_id_fkey" FOREIGN KEY ("informe_vocero_id") REFERENCES "informes_vocero"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "condicionamientos_pendientes" ADD CONSTRAINT "condicionamientos_pendientes_informe_vocero_id_fkey" FOREIGN KEY ("informe_vocero_id") REFERENCES "informes_vocero"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analisis_vocero" ADD CONSTRAINT "analisis_vocero_informe_vocero_id_fkey" FOREIGN KEY ("informe_vocero_id") REFERENCES "informes_vocero"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "informes_transversal" ADD CONSTRAINT "informes_transversal_ficha_id_fkey" FOREIGN KEY ("ficha_id") REFERENCES "fichas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "informes_transversal" ADD CONSTRAINT "informes_transversal_periodo_id_fkey" FOREIGN KEY ("periodo_id") REFERENCES "periodos_reporte"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "informes_transversal" ADD CONSTRAINT "informes_transversal_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "aprendices_pendientes_evidencia" ADD CONSTRAINT "aprendices_pendientes_evidencia_informe_transversal_id_fkey" FOREIGN KEY ("informe_transversal_id") REFERENCES "informes_transversal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analisis_transversal" ADD CONSTRAINT "analisis_transversal_periodo_id_fkey" FOREIGN KEY ("periodo_id") REFERENCES "periodos_reporte"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analisis_transversal" ADD CONSTRAINT "analisis_transversal_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "juicios_evaluativos" ADD CONSTRAINT "juicios_evaluativos_ficha_id_fkey" FOREIGN KEY ("ficha_id") REFERENCES "fichas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "juicios_evaluativos" ADD CONSTRAINT "juicios_evaluativos_periodo_id_fkey" FOREIGN KEY ("periodo_id") REFERENCES "periodos_reporte"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "juicios_evaluativos" ADD CONSTRAINT "juicios_evaluativos_registrado_por_id_fkey" FOREIGN KEY ("registrado_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "juicios_evaluativos" ADD CONSTRAINT "juicios_evaluativos_actualizado_por_id_fkey" FOREIGN KEY ("actualizado_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vinculos_soporte" ADD CONSTRAINT "vinculos_soporte_periodo_id_fkey" FOREIGN KEY ("periodo_id") REFERENCES "periodos_reporte"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vinculos_soporte" ADD CONSTRAINT "vinculos_soporte_ficha_id_fkey" FOREIGN KEY ("ficha_id") REFERENCES "fichas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vinculos_soporte" ADD CONSTRAINT "vinculos_soporte_juicio_evaluativo_id_fkey" FOREIGN KEY ("juicio_evaluativo_id") REFERENCES "juicios_evaluativos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vinculos_soporte" ADD CONSTRAINT "vinculos_soporte_informe_vocero_id_fkey" FOREIGN KEY ("informe_vocero_id") REFERENCES "informes_vocero"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vinculos_soporte" ADD CONSTRAINT "vinculos_soporte_informe_transversal_id_fkey" FOREIGN KEY ("informe_transversal_id") REFERENCES "informes_transversal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vinculos_soporte" ADD CONSTRAINT "vinculos_soporte_analisis_transversal_id_fkey" FOREIGN KEY ("analisis_transversal_id") REFERENCES "analisis_transversal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vinculos_soporte" ADD CONSTRAINT "vinculos_soporte_registrado_por_id_fkey" FOREIGN KEY ("registrado_por_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vinculos_soporte" ADD CONSTRAINT "vinculos_soporte_revisado_por_id_fkey" FOREIGN KEY ("revisado_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- =============================================================================
-- Restricciones de integridad de dominio (CHECK >= 0 y URL HTTPS)
-- Nota: NULL = "sin diligenciar"; 0 = cero reportado explícitamente.
-- No se impone completos + pendientes = evaluados.
-- =============================================================================

ALTER TABLE "informes_vocero"
  ADD CONSTRAINT "informes_vocero_cantidad_aprendices_nonneg" CHECK ("cantidad_aprendices" IS NULL OR "cantidad_aprendices" >= 0),
  ADD CONSTRAINT "informes_vocero_cantidad_activos_nonneg" CHECK ("cantidad_activos" IS NULL OR "cantidad_activos" >= 0);

ALTER TABLE "informes_transversal"
  ADD CONSTRAINT "informes_transversal_cantidad_aprendices_nonneg" CHECK ("cantidad_aprendices" IS NULL OR "cantidad_aprendices" >= 0);

ALTER TABLE "juicios_evaluativos"
  ADD CONSTRAINT "juicios_evaluativos_evaluados_nonneg" CHECK ("cantidad_evaluados" IS NULL OR "cantidad_evaluados" >= 0),
  ADD CONSTRAINT "juicios_evaluativos_completos_nonneg" CHECK ("cantidad_juicios_completos" IS NULL OR "cantidad_juicios_completos" >= 0),
  ADD CONSTRAINT "juicios_evaluativos_pendientes_nonneg" CHECK ("cantidad_juicios_pendientes" IS NULL OR "cantidad_juicios_pendientes" >= 0);

ALTER TABLE "vinculos_soporte"
  ADD CONSTRAINT "vinculos_soporte_url_https" CHECK ("url" LIKE 'https://%');
