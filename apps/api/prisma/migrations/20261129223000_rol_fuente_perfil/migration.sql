-- Campo informativo para conservar el rol de referencia del listado fuente
-- (no otorga permisos; la autorización sigue dependiendo de asignaciones_ficha).
ALTER TABLE "perfiles_instructor" ADD COLUMN "rol_fuente" TEXT;
