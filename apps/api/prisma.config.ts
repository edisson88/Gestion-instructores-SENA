import 'dotenv/config';
import { defineConfig } from 'prisma/config';

/**
 * Configuración de Prisma 7 para PostgreSQL en Neon.
 * - La CLI de Prisma (migrate dev / deploy / status) utiliza la conexión
 *   DIRECTA (DIRECT_URL, sin "-pooler") para evitar problemas con advisory locks
 *   en PgBouncer. Si no está definida, cae en DATABASE_URL.
 * - La aplicación en tiempo de ejecución usa DATABASE_URL (conexión POOLED)
 *   mediante @prisma/adapter-pg (ver src/prisma/prisma.service.ts).
 */
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? '',
  },
});
