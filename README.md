# Gestión de Informes Finales — Instructores y Coordinación SENA

Webapp (MVP) para la gestión y seguimiento de informes finales de instructores (**Vocero** y **Transversal**) y supervisión por parte de **Coordinación Académica** en el SENA.

> **Estado actual:** En construcción (**Etapa 1** en progreso). Ya cuenta con la estructura base del monorepo, esquema Prisma para PostgreSQL en Neon y módulos iniciales de la API (`auth`, `usuarios`, `academico`, control de acceso por rol y ficha).

---

## Arquitectura y Stack

Monorepo gestionado con **npm workspaces**:

- **`apps/api`**: NestJS + TypeScript + Prisma 7 (`@prisma/adapter-pg`) + PostgreSQL alojado en **Neon** + OpenAPI/Swagger.
- **`apps/web`**: Next.js + TypeScript + Material UI (MUI).

### Decisiones clave del producto
- **Roles:** `COORDINACION` (sistema) y asignaciones por ficha/periodo como `VOCERO` o `TRANSVERSAL`. Ningún usuario puede otorgarse roles privilegiados a sí mismo.
- **Solicitudes de registro:** Los instructores sin credenciales pueden enviar una solicitud que queda `PENDIENTE` hasta validación e ingreso por coordinación.
- **Diligenciamiento manual:** Sin importación ni procesamiento de archivos Excel en el MVP.
- **Soportes en OneDrive institucional:** La plataforma no almacena archivos; únicamente registra la URL (`HTTPS`) del soporte y su estado de revisión (`PENDIENTE`, `VERIFICADO`, `DEVUELTO`) con observaciones de coordinación.
- **Autorización en API:** Todo acceso se valida por rol y por ficha asignada en el backend.
- **Conteos de Juicios Evaluativos (SOFIA Plus):** Enteros no negativos (`NULL` = sin diligenciar, `0` = cero reportado), sin imponer `completos + pendientes = evaluados`.

---

## Estructura del Monorepo

```text
Gestion-instructores-SENA/
├── package.json              # Scripts raíz y configuración de npm workspaces
├── .gitignore
├── apps/
│   ├── api/                  # Backend NestJS + Prisma
│   │   ├── prisma/
│   │   │   └── schema.prisma # Modelo de datos completo (identidad, académico, informes, soportes)
│   │   └── src/
│   │       ├── common/       # Guards de autenticación/roles, seguridad (scrypt), normalización
│   │       ├── config/       # Validación de variables de entorno
│   │       ├── modules/      # Módulos de negocio (auth, usuarios, academico, ...)
│   │       └── prisma/       # PrismaService con adaptador pg para Neon
│   └── web/                  # Frontend Next.js + MUI
└── README.md
```

---

## Requisitos Previos

- **Node.js** `>= 22.12.0`
- **npm** `>= 10`
- Cuenta y proyecto en **[Neon](https://neon.tech)** (PostgreSQL)

---

## Instalación Local

```bash
git clone https://github.com/edisson88/Gestion-instructores-SENA.git
cd Gestion-instructores-SENA
npm install
```

### Variables de Entorno (`apps/api/.env`)

Crea un archivo `.env` dentro de `apps/api/` (nunca lo subas al repositorio) con las cadenas de conexión copiadas desde tu proyecto en Neon:

```env
NODE_ENV=development
PORT=4000

# Conexión POOLED de Neon (host con "-pooler") para la aplicación en ejecución
DATABASE_URL="postgresql://USUARIO:PASSWORD@EP-EJEMPLO-pooler.REGION.aws.neon.tech/neondb?sslmode=require"

# Conexión DIRECTA de Neon (sin "-pooler") para migraciones de Prisma
DIRECT_URL="postgresql://USUARIO:PASSWORD@EP-EJEMPLO.REGION.aws.neon.tech/neondb?sslmode=require"

CORS_ORIGINS="http://localhost:3000"
SESSION_TTL_HOURS=12
SWAGGER_ENABLED=true
```

---

## Comandos Principales

Desde la raíz del monorepo:

| Comando | Descripción |
| :--- | :--- |
| `npm run dev` | Ejecuta API y Web en paralelo en modo desarrollo |
| `npm run dev:api` | Ejecuta solo la API NestJS en modo watch |
| `npm run dev:web` | Ejecuta solo el frontend Next.js |
| `npm run build` | Compila API y Web |
| `npm run typecheck` | Verifica tipos TypeScript en ambos workspaces |
| `npm run test` | Ejecuta pruebas unitarias de la API |
| `npm run db:generate` | Genera el cliente Prisma |
| `npm run db:migrate:dev` | Aplica migraciones en desarrollo |
| `npm run db:migrate:deploy` | Aplica migraciones en producción |
| `npm run db:migrate:status` | Consulta el estado de migraciones |

---

## Despliegue Previsto (Railway + Neon)

El monorepo está preparado para desplegar dos servicios independientes en **Railway** apuntando a una base de datos externa en **Neon**:

1. **Servicio API (`apps/api`)**:
   - Build: `npm run build -w @sena/api`
   - Start: `npm run db:migrate:deploy && npm run start:prod -w @sena/api`
   - Variables: `NODE_ENV=production`, `DATABASE_URL` (pooled), `DIRECT_URL` (directa), `CORS_ORIGINS` (URL pública de la web), `SESSION_TTL_HOURS`, `SWAGGER_ENABLED`.
2. **Servicio Web (`apps/web`)**:
   - Build: `npm run build -w @sena/web`
   - Start: `npm run start -w @sena/web`
   - Variables: `NEXT_PUBLIC_API_URL` apuntando al dominio público de la API.

---

## Hoja de Ruta (Etapa 1)

- [x] Estructura del monorepo con npm workspaces
- [x] Esquema de base de datos en Prisma (`schema.prisma`)
- [x] Módulos base de API: autenticación (`scrypt` + sesiones opacas), usuarios/importación supervisada y estructura académica
- [ ] Módulos restantes de Etapa 1: solicitudes de registro, juicios evaluativos SOFIA Plus, vínculos de soporte OneDrive y dashboard de coordinación
- [ ] Migración inicial versionada y scripts de bootstrap/seed
- [ ] Interfaz Next.js + MUI para login, vista de instructor y panel de coordinación
