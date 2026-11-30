# Contexto del Proyecto — Informes Finales SENA (Handoff para continuar en nuevo chat)

> **Cómo usar este archivo:** Si inicias un chat nuevo, copia y pega este documento (o indícale al asistente que lea `docs/CONTEXTO_PROYECTO.md` y `README.md`) para continuar exactamente desde donde quedamos sin perder contexto.

---

## 1. Resumen del proyecto y stack

Webapp para la gestión manual de informes finales de instructores y seguimiento por parte de Coordinación Académica en el SENA.

- **Monorepo:** `npm workspaces` (`apps/api`, `apps/web`).
- **Backend (`apps/api`):** NestJS 11 + TypeScript (`tsc`, sin `@nestjs/cli`) + Prisma 7 (`@prisma/adapter-pg`) + PostgreSQL alojado en **Neon** + OpenAPI/Swagger (`/api/docs`) + pruebas unitarias con runner nativo de Node 22 (`node:test`).
- **Frontend (`apps/web`):** Next.js 16 (App Router) + TypeScript + Material UI **v9** (`@mui/material@9.6.0` — nota: en MUI v9 las props de layout como `justifyContent`, `alignItems`, `fontWeight`, `display` van dentro de `sx={{ ... }}`, y `TextField` usa `slotProps`).
- **Restricciones:** Sin Hasura, sin Supabase, sin GraphQL, sin almacenamiento de archivos en el servidor (soportes solo como URL `HTTPS` en OneDrive institucional).

---

## 2. Reglas de producto y decisiones acordadas

1. **Catálogo de roles (`roles` en PostgreSQL):**
   - `ambito = 'SISTEMA'` (asignado en `usuarios.rol_sistema_id`):
     - `ADMIN` (administración total; solo `ADMIN` puede crear/modificar cuentas `ADMIN`)
     - `COORDINADOR` (gestión académica, solicitudes, asignaciones, revisión de soportes)
     - `INSTRUCTOR` (acceso solo a sus fichas asignadas)
   - `ambito = 'FICHA'` (asignado en `asignaciones_ficha.rol_id` por ficha y periodo):
     - `VOCERO` (máximo 1 vocero activo por ficha/periodo)
     - `TRANSVERSAL`
     - `COMPLEMENTARIO`
     - `ETAPA_PRODUCTIVA`
2. **Solicitudes de registro (`/solicitar-acceso`):** quedan en `PENDIENTE` y nunca otorgan acceso hasta que Coordinación/Admin apruebe la solicitud y asigne contraseña temporal y fichas.
3. **Soportes en OneDrive:** solo URL `HTTPS` validada en API y BD (`CHECK`), con estado `PENDIENTE` / `VERIFICADO` / `DEVUELTO`, revisor, fecha y observación obligatoria al devolver. Abrir el vínculo no equivale a verificar permisos.
4. **Conteos manuales (`Juicios evaluativos SOFIA Plus`):** enteros `>= 0` (`NULL` = *sin diligenciar*, `0` = cero reportado). **No imponer** `completos + pendientes = evaluados`.
5. **Línea base de fichas (`lineas_base_ficha`):**
   - Separada de `juicios_evaluativos`, `informes_vocero` e `informes_transversal`.
   - Fecha de corte inicial desconocida (`NULL`).
   - **Decisión actual del usuario:** por ahora los instructores asignados a una ficha **sí pueden editar directamente** las estadísticas de la línea base (`Matriculados`, `En formación`, `Participando`, `Retirados`, `Cancelados`, `En proceso de cancelación`, fecha de corte y observaciones) desde `/instructor` (botón *«Editar estadísticas»*). Al guardar, pasa automáticamente a `estadoRevision = 'REVISADO'`.
6. **Normalización de fichas:** `normalizarProgramaFormacion()` y `normalizarNivelFormacion()` en `apps/api/src/common/utils/normalize.ts` unifican tildes, ortografía y capitalización (`Tecnólogo`, `Técnico`, `Técnico (Oferta cerrada)`).

---

## 3. Estado actual de la base de datos en Neon

- **Base remota activa:** Neon PostgreSQL (`neondb`), configurada con `DATABASE_URL` (pooled) y `DIRECT_URL` (directa) en `apps/api/.env` (archivo local ignorado por Git).
- **4 migraciones versionadas aplicadas en Neon:**
  1. `20261129000000_init` — esquema base completo (identidad, académico, informes vocero/transversal, juicios, soportes, `CHECK >= 0` y `HTTPS`).
  2. `20261129200000_tabla_roles` — tabla catálogo `roles` (`SISTEMA` y `FICHA`).
  3. `20261129223000_rol_fuente_perfil` — columna informativa `perfiles_instructor.rol_fuente`.
  4. `20261129230000_linea_base_fichas` — tabla `lineas_base_ficha` (idempotente por `(ficha_id, fuente)`).
- **Datos reales ya cargados en Neon:**
  - Cuentas privilegiadas iniciales configuradas (Coordinación y Administración).
  - **60 instructores** cargados con perfil (`perfiles_instructor`, `rol_fuente` poblado) y contraseña temporal con cambio obligatorio en primer ingreso (`debe_cambiar_password = true`).
  - **54 fichas** importadas desde `data/fichas_base_para_importar.json` con su **línea base** (`54` registros), con `programa_formacion` y `nivel_formacion` normalizados (y 3 fichas invertidas `3607661`, `3607670`, `3607671` revisables desde la UI).
  - Periodo `2026-2` creado y asignaciones iniciales cargadas.

---

## 4. Módulos ya funcionales

### Backend (`apps/api/src/modules/`)
- `auth`: login, logout, me, cambiar-password (`scrypt` + sesiones opacas SHA-256).
- `usuarios`: CRUD de usuarios, contraseña temporal e `ImportacionInstructoresService` (previsualizar/aplicar JSON anti-duplicados).
- `academico`: `GET /api/roles`, CRUD de periodos, fichas y asignaciones.
- `solicitudes`: solicitud pública (`PENDIENTE`) + listado, aprobación y rechazo por coordinación.
- `instructor`: `GET /api/instructor/mis-fichas` (incluye `lineaBase`, `juicioResumen`, `soporteVigente`) y `PUT /api/instructor/fichas/:fichaId/periodos/:periodoId/linea-base`.
- `juicios`: `GET/PUT /api/fichas/:fichaId/periodos/:periodoId/juicios` (SOFIA Plus + vínculo OneDrive).
- `soportes`: registro y revisión (`VERIFICADO` / `DEVUELTO` con observación).
- `coordinacion`: `GET /api/coordinacion/dashboard` (métricas agregadas reales de SOFIA Plus + línea base por ficha).
- `importacion-fichas`: `GET /previsualizar`, `POST /confirmar` (transaccional en lote e idempotente, exige `periodoId` para asignaciones), `PATCH /linea-base/:id/revisar`.
- `health`: `GET /api/health` (API + PostgreSQL).

### Frontend (`apps/web/src/`)
- `/login`, `/solicitar-acceso`, `/cambiar-password`.
- `/instructor`: tarjetas de fichas asignadas con estadísticas de línea base editables (*«Editar estadísticas»*) y acceso a *«Juicios SOFIA Plus»*.
- `/instructor/fichas/[fichaId]`: formulario manual de Juicios evaluativos SOFIA Plus + OneDrive con instrucciones de compartido en lectura.
- `/coordinacion`:
  - Pestaña **Avance de fichas** (KPIs SOFIA Plus, tabla con columna de línea base y revisión de soportes OneDrive).
  - Pestaña **Instructores y asignaciones** (listado de instructores, búsqueda, filtro por rol de sistema y por **rol fuente**, asignar/desactivar fichas y roles, crear usuarios, clave temporal).
  - Pestaña **Fichas y periodos** (crear/abrir/cerrar periodos, crear/buscar/activar fichas).
  - Pestaña **Importación línea base** (previsualización de las 54 fichas, alertas, intercambio de programa/nivel invertidos, selección manual de instructores y confirmación idempotente).
  - Pestaña **Solicitudes de registro** (aprobar/rechazar solicitudes pendientes).

---

## 5. Comandos esenciales

```powershell
# Desarrollo (API en :4000 y Web en :3000 en paralelo)
npm run dev

# Compilación y verificaciones
npm run build:api
npm run typecheck
npm run test

# Migraciones Prisma contra Neon
npm run db:generate
npm run db:migrate:deploy
npm run db:migrate:status
```

---

## 6. Próximos pasos pendientes (continuación de Etapa 2)

1. Mostrar los 6 contadores completos (`Mat`, `Form`, `Part`, `Ret`, `Canc`, `Proc`) y/o tarjetas resumen de la línea base en `/coordinacion` (separadas de SOFIA Plus).
2. **Módulo Informe del Vocero (API + Web):** reportados para cancelación (por aprendiz), condicionamientos sin levantar (por aprendiz), análisis del vocero y sus soportes OneDrive (las tablas ya existen en `schema.prisma`).
3. **Módulo Informe Transversal / Complementario / Etapa Productiva (API + Web):** aprendices pendientes de evidencia, registro por ficha/instructor y análisis general por periodo (las tablas ya existen en `schema.prisma`).
4. **Utilidades de gestión:** copiar asignaciones de un periodo anterior al siguiente; despliegue productivo en **Railway + Neon**.
