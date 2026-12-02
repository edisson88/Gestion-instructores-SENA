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
7. **Registro manual de fichas por el instructor (decisión del usuario):** el instructor puede registrar desde `/instructor` (*«Registrar ficha»*) una ficha que le asignaron. La asignación queda **activa de inmediato** (sin aprobación) en el periodo abierto, con el rol elegido (máx. 1 `VOCERO`). Si el número ya existe, **no se duplica**: solo se vincula al instructor sin tocar los datos de la ficha. Puede incluir opcionalmente número, programa, nivel, jornada, sede y estadísticas de línea base (6 contadores + fechas lectiva/productiva/fin/corte); la línea base solo se crea si la ficha no tiene una. Coordinación ve estas asignaciones con la etiqueta *«Autorregistro»* (`asignada_por_id = usuario_id`).

---

## 3. Estado actual de la base de datos en Neon

- **Base remota activa:** Neon PostgreSQL (`neondb`), configurada con `DATABASE_URL` (pooled) y `DIRECT_URL` (directa) en `apps/api/.env` (archivo local ignorado por Git).
- **6 migraciones versionadas aplicadas en Neon:**
  1. `20261129000000_init` — esquema base completo (identidad, académico, informes vocero/transversal, juicios, soportes, `CHECK >= 0` y `HTTPS`).
  2. `20261129200000_tabla_roles` — tabla catálogo `roles` (`SISTEMA` y `FICHA`).
  3. `20261129223000_rol_fuente_perfil` — columna informativa `perfiles_instructor.rol_fuente`.
  4. `20261129230000_linea_base_fichas` — tabla `lineas_base_ficha` (idempotente por `(ficha_id, fuente)`).
  5. `20261130104500_historial_estadisticas_ficha` — tabla *append-only* `historial_estadisticas_ficha` con punto inicial sembrado desde las 54 líneas base para gráficas de evolución por fecha sin crear periodos mensuales.
  6. `20261202094500_campos_complementaria` — columnas `cantidad_inscritos`, `cantidad_certificados` y `cantidad_cancelados` (`CHECK >= 0`) en `informes_transversal` para el formulario específico de **Informe Complementaria**.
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
- `instructor`: `GET /api/instructor/mis-fichas`, `GET /api/instructor/fichas-disponibles`, `POST /api/instructor/fichas/vincular` (selector desplegable de fichas existentes), `POST /api/instructor/fichas` (crear ficha nueva) y `PUT /api/instructor/fichas/:fichaId/periodos/:periodoId/linea-base`.
- `juicios`: `GET/PUT /api/fichas/:fichaId/periodos/:periodoId/juicios` (SOFIA Plus + vínculo OneDrive).
- `informe-vocero`: `GET/PUT /api/fichas/:fichaId/periodos/:periodoId/informe-vocero`, `POST/DELETE .../cancelaciones`, `POST/DELETE .../condicionamientos` y `POST .../soportes` (solo editable por rol `VOCERO` en periodo abierto; lectura para asignados y Coordinación/Admin).
- `informe-transversal`: `GET/PUT /api/fichas/:fichaId/periodos/:periodoId/informe-transversal`, `POST/DELETE .../aprendices-pendientes`, `POST .../soportes` y `GET/PUT/POST /api/periodos/:periodoId/analisis-transversal` (editable por roles `TRANSVERSAL`, `COMPLEMENTARIO`, `ETAPA_PRODUCTIVA` en periodo abierto; consulta y revisión para Coordinación/Admin).
- `soportes`: registro y revisión (`VERIFICADO` / `DEVUELTO` con observación).
- `coordinacion`: `GET /api/coordinacion/dashboard` (métricas agregadas reales de SOFIA Plus + `metricasLineaBase` + fichas) y `GET /api/coordinacion/fichas/:fichaId/historial-estadisticas` (serie temporal para evolución y gráficas).
- `importacion-fichas`: `GET /previsualizar`, `POST /confirmar` (transaccional en lote e idempotente, exige `periodoId` para asignaciones), `PATCH /linea-base/:id/revisar`.
- `health`: `GET /api/health` (API + PostgreSQL).

### Frontend (`apps/web/src/`)
- `/login`, `/solicitar-acceso`, `/cambiar-password`.
- `/instructor`: tarjetas diferenciadas por rol en cada ficha (el Vocero ve Juicios SOFIA Plus, Informe del vocero y Editar estadísticas; Transversal/Complementario/Etapa Productiva ve estadísticas en solo lectura + únicamente el botón *Informe transversal*), más botón *Registrar ficha* con selector desplegable de fichas existentes (y pestaña secundaria para crear ficha nueva).
- `/instructor/fichas/[fichaId]`: formulario manual de Juicios evaluativos SOFIA Plus + OneDrive (también en modo consulta desde Coordinación).
- `/instructor/fichas/[fichaId]/vocero`: formulario de Informe del Vocero con 3 secciones (resumen y análisis del vocero, aprendices reportados para cancelación y condicionamientos sin levantar; modo consulta para Coordinación).
- `/instructor/fichas/[fichaId]/transversal`: vista colaborativa multi-instructor diferenciada por rol: para `TRANSVERSAL` / `ETAPA_PRODUCTIVA` muestra registro general/competencias + aprendices pendientes de evidencia; para `COMPLEMENTARIO` muestra **Informe Complementaria** con aprendices inscritos, certificados, cancelados y observaciones (sin soportes OneDrive; modo consulta y consolidado para Coordinación).
- `/instructor/analisis-transversal`: análisis general del periodo por instructor (sin soportes OneDrive).
- `/coordinacion`:
  - Pestaña **Dashboard BI** (primera vista — `DashboardBiPanel.tsx` con `recharts`: filtros interactivos en cascada por Programa, Rol fuente del vocero y Ficha; KPIs dinámicos, Donut de distribución, Barras apiladas de cumplimiento, Comparativo horizontal por programa/ficha y LineChart de evolución histórica por ficha).
  - Pestaña **Fichas y estadísticas** (segunda vista: 6 tarjetas KPI de la línea base separadas de SOFIA Plus, búsqueda/filtro por estado y tabla con Ficha/Programa, Vocero, Transversal, Etapa Productiva y los 6 contadores `Mat`, `Form`, `Part`, `Ret`, `Canc`, `Proc`).
  - Pestaña **Juicios SOFIA Plus** (tercera vista: KPIs SOFIA Plus, avance de diligenciamiento y revisión de soportes OneDrive).
  - Pestaña **Informes de vocero** (KPIs de avance, cancelaciones, condicionamientos y análisis del vocero + acceso a detalle).
  - Pestaña **Informes transversales** (cuarta vista: KPIs de avance por ficha y análisis generales del periodo, aprendices pendientes de evidencia y soportes OneDrive + acceso a detalle/revisión).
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

## 6. Próximos pasos pendientes

1. **Utilidades de gestión:** copiar asignaciones de un periodo anterior al siguiente; despliegue productivo en **Railway + Neon**.
