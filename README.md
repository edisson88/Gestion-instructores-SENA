# Gestión de Informes Finales — Instructores y Coordinación SENA

MVP de aplicación web para el registro manual y seguimiento de informes finales de instructores (**Vocero** y **Transversal**) y supervisión por parte de **Coordinación Académica** en el SENA.

> **Estado actual:** **Etapa 1 completada y compilando.** Incluye monorepo npm workspaces, modelo de datos completo en Prisma 7 para PostgreSQL en Neon con primera migración versionada, autenticación con sesiones opacas y hash `scrypt`, control de acceso por rol y por ficha asignada en la API, flujo funcional completo de **Juicios evaluativos en SOFIA Plus** + soportes en OneDrive + **Dashboard de coordinación** + solicitudes de registro pendientes.

---

## Arquitectura y Stack

Monorepo con **npm workspaces**:

- **`apps/api`**: NestJS 11 + TypeScript + Prisma 7 (`@prisma/adapter-pg`) + PostgreSQL alojado en **Neon** + OpenAPI/Swagger (`/api/docs`).
- **`apps/web`**: Next.js 16 (App Router) + TypeScript + Material UI (MUI v9), interfaz en español adaptable a móvil y escritorio.

Sin Hasura, sin Supabase, sin GraphQL y sin almacenamiento de archivos en el servidor.

---

## Reglas de Producto y Supuestos de Dominio

1. **Catálogo de roles (`roles`) y autorización:**
   - **Roles de sistema (`ambito = 'SISTEMA'`):** `ADMIN` (administración total), `COORDINADOR` (coordinación académica) e `INSTRUCTOR` (acceso sobre sus fichas asignadas).
   - **Roles por ficha y periodo (`ambito = 'FICHA'`):** `VOCERO`, `TRANSVERSAL`, `COMPLEMENTARIO` y `ETAPA_PRODUCTIVA` (un instructor puede tener roles distintos en fichas distintas).
   - **Supuesto de dominio:** cada ficha tiene a lo sumo un `VOCERO` activo por periodo; puede tener múltiples instructores en los demás roles.
   - **Supuesto de dominio (Etapa 1):** cualquier instructor con asignación activa en la ficha (`VOCERO`, `TRANSVERSAL`, `COMPLEMENTARIO` o `ETAPA_PRODUCTIVA`) puede consultar y diligenciar los **Juicios evaluativos en SOFIA Plus** de esa ficha mientras el periodo esté `ABIERTO`. La API rechaza cualquier acceso de instructores no asignados (ocultar botones en la web no se considera autorización).
   - Ningún usuario puede modificar su propio rol ni estado, y solo `ADMIN` puede crear o modificar cuentas `ADMIN`.
2. **Solicitudes de registro:** un instructor sin credenciales puede registrarse desde `/solicitar-acceso`. La solicitud queda en estado `PENDIENTE` y **no otorga acceso** hasta que Coordinación la apruebe, cree la cuenta con contraseña temporal y asigne sus fichas.
3. **Diligenciamiento manual:** no se importan ni procesan archivos Excel en el MVP.
4. **Soportes en OneDrive institucional:** la webapp solo guarda URLs `HTTPS` (validadas en API y BD con `CHECK`) y su historial de revisión (`PENDIENTE`, `VERIFICADO`, `DEVUELTO`, revisor, fecha y observación). No se integra con Microsoft Graph ni se almacenan archivos. Abrir el vínculo no equivale a verificar permisos.
5. **Conteos manuales en Juicios evaluativos:** todos los conteos son enteros no negativos (`CHECK >= 0`). `NULL` representa **«sin diligenciar»** y `0` representa **cero reportado explícitamente**. No se impone la regla `completos + pendientes = evaluados` mientras se acuerda la definición institucional.
6. **Importación supervisada de instructores (preparada):** el servicio `ImportacionInstructoresService` (`POST /api/usuarios/importacion/previsualizar` y `/aplicar`) recibe lotes JSON ya estructurados y evita duplicados por correo normalizado y número de documento. Las cuentas importadas se crean sin contraseña hasta habilitación por coordinación.
7. **Registro manual de fichas por el instructor:** desde `/instructor` (botón *«Registrar ficha»*, `POST /api/instructor/fichas`) el instructor puede registrar una ficha que Coordinación le asignó y que no aparece en su panel. La asignación queda **activa de inmediato** en el periodo `ABIERTO` seleccionado con el rol elegido (respetando un único `VOCERO` activo). Si el número de ficha ya existe **no se duplica ni se sobrescriben sus datos**: solo se vincula al instructor. Las estadísticas de línea base son opcionales y solo se crean si la ficha aún no tiene una (`fuente = 'REGISTRO_INSTRUCTOR'`). En Coordinación estas asignaciones se identifican con la etiqueta *«Autorregistro»* (`asignada_por_id = usuario_id`).

---

## Estructura del Proyecto

```text
Gestion-instructores-SENA/
├── package.json
├── .gitignore
├── README.md
└── apps/
    ├── api/
    │   ├── .env.example
    │   ├── prisma.config.ts               # Prisma 7: CLI usa DIRECT_URL (sin pooler)
    │   ├── prisma/
    │   │   ├── schema.prisma              # Esquema completo de Etapa 1 y modelos preparados Etapa 2
    │   │   └── migrations/
    │   │       ├── migration_lock.toml
    │   │       └── 20261129000000_init/
    │   │           └── migration.sql      # Migración inicial + CHECK (>= 0 y HTTPS)
    │   └── src/
    │       ├── common/                    # AuthGuard, FichaAccessService, scrypt, validadores
    │       ├── config/                    # Validación estricta de variables de entorno
    │       ├── prisma/                    # PrismaService con @prisma/adapter-pg (DATABASE_URL pooled)
    │       ├── modules/
    │       │   ├── auth/                  # Login, logout, me, cambio de contraseña
    │       │   ├── usuarios/              # Gestión de usuarios + importación supervisada
    │       │   ├── academico/             # Periodos, fichas y asignaciones
    │       │   ├── solicitudes/           # Solicitudes de registro (público + aprobación/rechazo)
    │       │   ├── instructor/            # Mis fichas asignadas por periodo
    │       │   ├── juicios/               # Juicios evaluativos SOFIA Plus por ficha/periodo
    │       │   ├── soportes/              # Registro y revisión de vínculos OneDrive
    │       │   ├── coordinacion/          # Dashboard de avance y métricas reales
    │       │   └── health/                # Verificación de salud API + PostgreSQL
    │       └── scripts/
    │           ├── bootstrap-coordinacion.ts
    │           └── seed-demo.ts
    └── web/
        ├── .env.example
        └── src/
            ├── app/
            │   ├── login/
            │   ├── solicitar-acceso/
            │   ├── cambiar-password/
            │   ├── instructor/
            │   │   └── fichas/[fichaId]/  # Formulario Juicios SOFIA Plus + OneDrive
            │   └── coordinacion/          # Dashboard avance, revisión soportes y solicitudes
            ├── components/
            └── lib/
```

---

## Requisitos Previos

- **Node.js** `>= 22.12.0`
- **npm** `>= 10`
- Proyecto PostgreSQL en **[Neon](https://neon.tech)**

---

## Instalación Local y Conexión a Neon

### 1. Instalar dependencias

```bash
npm install
```

### 2. Configurar variables de entorno

Copia los archivos de ejemplo (nunca subas `.env` ni `.env.local` a Git):

- `apps/api/.env.example` → `apps/api/.env`
- `apps/web/.env.example` → `apps/web/.env.local`

En **Neon** (Console → tu proyecto → *Connection Details*), copia las **dos** cadenas de conexión en `apps/api/.env`:

1. **`DATABASE_URL`** (opción **Pooled connection**, host con `-pooler`): usada por NestJS (`@prisma/adapter-pg`) en tiempo de ejecución.
2. **`DIRECT_URL`** (opción **Direct connection**, sin `-pooler`): usada por la CLI de Prisma (`prisma.config.ts`) para aplicar migraciones.

```env
NODE_ENV=development
PORT=4000
DATABASE_URL="postgresql://USUARIO:PASSWORD@EP-EJEMPLO-pooler.REGION.aws.neon.tech/neondb?sslmode=require"
DIRECT_URL="postgresql://USUARIO:PASSWORD@EP-EJEMPLO.REGION.aws.neon.tech/neondb?sslmode=require"
CORS_ORIGINS="http://localhost:3000"
SESSION_TTL_HOURS=12
SWAGGER_ENABLED=true
```

### 3. Generar cliente Prisma y aplicar la migración en Neon

```bash
npm run db:generate
npm run db:migrate:deploy
npm run db:migrate:status
```

### 4. Crear la primera cuenta de Coordinación (controlado por entorno)

Define en `apps/api/.env` (o en la sesión de consola) una contraseña segura de al menos 10 caracteres con letras y números:

```env
BOOTSTRAP_COORDINACION_EMAIL="coordinacion@tu-dominio.edu.co"
BOOTSTRAP_COORDINACION_NOMBRE="Coordinación Académica"
BOOTSTRAP_COORDINACION_PASSWORD="<tu-clave-segura>"
```

Compila la API y ejecuta el bootstrap:

```bash
npm run build:api
npm run bootstrap:coordinacion
```

### 5. (Opcional) Cargar datos ficticios de demostración

Define `DEMO_INSTRUCTOR_PASSWORD` en `apps/api/.env` (mín. 10 caracteres con letras y números) y ejecuta:

```bash
npm run seed:demo
```

Esto crea 1 periodo abierto (`2026-2`), 3 fichas ficticias (`2900001`, `2900002`, `2900003`), 2 instructores ficticios (`instructor.demo1@example.com`, `instructor.demo2@example.com`), asignaciones y 1 borrador inicial de ejemplo (dejando 2 fichas sin diligenciar para verificar que el dashboard distinga «sin diligenciar» de `0`).

### 6. Ejecutar en desarrollo

```bash
npm run dev
```

- **Web:** `http://localhost:3000`
- **API:** `http://localhost:4000/api`
- **Swagger / OpenAPI:** `http://localhost:4000/api/docs`
- **Healthcheck:** `http://localhost:4000/api/health`

---

## Comandos Útiles del Monorepo

| Comando | Descripción |
| :--- | :--- |
| `npm run dev` | Inicia API y Web en paralelo |
| `npm run build` | Compila `@sena/api` (incluye `prisma generate`) y `@sena/web` |
| `npm run typecheck` | Verificación TypeScript en ambos workspaces |
| `npm run test` | Pruebas unitarias de `@sena/api` (runner nativo Node 22) |
| `npm run db:generate` | Genera el cliente Prisma 7 |
| `npm run db:migrate:dev` | Crea/aplica migraciones en desarrollo |
| `npm run db:migrate:deploy` | Aplica migraciones versionadas en Neon/producción |
| `npm run db:migrate:status` | Verifica el estado de migraciones |
| `npm run bootstrap:coordinacion` | Crea la primera cuenta `COORDINACION` desde variables de entorno |
| `npm run seed:demo` | Carga datos ficticios mínimos para probar el flujo |

---

## Despliegue en Railway con Neon Externo

Despliega **dos servicios** desde este mismo repositorio en Railway:

### Servicio 1: API (`apps/api`)
- **Root Directory:** `/` (raíz del monorepo)
- **Build Command:** `npm install && npm run build -w @sena/api`
- **Start Command:** `npm run db:migrate:deploy && npm run start:prod -w @sena/api`
- **Variables de entorno:**
  - `NODE_ENV=production`
  - `DATABASE_URL` (cadena **pooled** de Neon)
  - `DIRECT_URL` (cadena **directa** de Neon)
  - `CORS_ORIGINS` (URL pública del servicio Web, p. ej. `https://tu-web.up.railway.app`)
  - `SESSION_TTL_HOURS=12`
  - `SWAGGER_ENABLED=false` (o `true` si se desea consultar `/api/docs`)
- **Healthcheck Path:** `/api/health`

### Servicio 2: Web (`apps/web`)
- **Root Directory:** `/` (raíz del monorepo)
- **Build Command:** `npm install && npm run build -w @sena/web`
- **Start Command:** `npm run start -w @sena/web`
- **Variables de entorno:**
  - `NEXT_PUBLIC_API_URL` (URL pública de la API con `/api`, p. ej. `https://tu-api.up.railway.app/api`)
  - `PORT` (inyectado automáticamente por Railway)

---

## Trabajo Pendiente para la Etapa 2

- Formularios y endpoints de **Informe del Vocero** (datos generales de ficha, aprendices reportados para cancelación, condicionamientos sin levantar y análisis del vocero).
- Formularios y endpoints de **Informe Transversal** (registro por ficha/instructor, aprendices pendientes de evidencia y análisis general por periodo).
- Interfaz visual en Coordinación para crear periodos/fichas/asignaciones y ejecutar la **importación supervisada de instructores** (el servicio backend anti-duplicados ya está implementado).
- Definición institucional de indicadores y reportes exportables (cuando se acuerden las reglas de negocio).
