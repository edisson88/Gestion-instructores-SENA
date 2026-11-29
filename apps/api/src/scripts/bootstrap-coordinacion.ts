import 'dotenv/config';
import { createPrismaClient } from '../prisma/prisma.service';
import { hashPassword, validatePasswordPolicy } from '../common/security/password';
import { normalizeEmail } from '../common/utils/normalize';

/**
 * Mecanismo controlado para crear la primera cuenta de COORDINACION.
 * Lee exclusivamente variables de entorno (sin contraseñas fijas en el código).
 */
async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  const emailRaw = process.env.BOOTSTRAP_COORDINACION_EMAIL;
  const nombre = process.env.BOOTSTRAP_COORDINACION_NOMBRE?.trim() || 'Coordinación Académica';
  const password = process.env.BOOTSTRAP_COORDINACION_PASSWORD;

  if (!databaseUrl) throw new Error('Falta DATABASE_URL en el entorno.');
  if (!emailRaw || !password) {
    throw new Error(
      'Debe definir BOOTSTRAP_COORDINACION_EMAIL y BOOTSTRAP_COORDINACION_PASSWORD en el entorno.',
    );
  }

  const policyError = validatePasswordPolicy(password);
  if (policyError) throw new Error(`Contraseña inválida: ${policyError}`);

  const email = normalizeEmail(emailRaw);
  const prisma = createPrismaClient(databaseUrl);

  try {
    const existente = await prisma.usuario.findUnique({ where: { email } });
    if (existente) {
      console.log(`La cuenta de coordinación (${email}) ya existe. No se realizaron cambios.`);
      return;
    }

    const passwordHash = await hashPassword(password);
    const created = await prisma.usuario.create({
      data: {
        email,
        nombreCompleto: nombre,
        rolSistema: 'COORDINACION',
        estado: 'ACTIVO',
        passwordHash,
        debeCambiarPassword: false,
      },
      select: { id: true, email: true, nombreCompleto: true, rolSistema: true },
    });

    console.log('Cuenta inicial de COORDINACION creada correctamente:', created);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('Error en bootstrap:coordinacion:', err instanceof Error ? err.message : err);
  process.exit(1);
});
