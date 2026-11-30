import 'dotenv/config';
import { createPrismaClient } from '../prisma/prisma.service';
import { hashPassword, validatePasswordPolicy } from '../common/security/password';
import { normalizeEmail } from '../common/utils/normalize';

/**
 * Mecanismo controlado para crear una cuenta inicial privilegiada (COORDINADOR o ADMIN).
 * Lee exclusivamente variables de entorno (sin contraseñas fijas en el código).
 *
 * Variables:
 *  - BOOTSTRAP_COORDINACION_EMAIL (obligatoria)
 *  - BOOTSTRAP_COORDINACION_NOMBRE (opcional)
 *  - BOOTSTRAP_COORDINACION_PASSWORD (obligatoria)
 *  - BOOTSTRAP_ROL_SISTEMA ("COORDINADOR" por defecto, o "ADMIN")
 */
async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  const emailRaw = process.env.BOOTSTRAP_COORDINACION_EMAIL;
  const rolCodigo = (process.env.BOOTSTRAP_ROL_SISTEMA?.trim().toUpperCase() || 'COORDINADOR') as
    | 'COORDINADOR'
    | 'ADMIN';
  const nombre =
    process.env.BOOTSTRAP_COORDINACION_NOMBRE?.trim() ||
    (rolCodigo === 'ADMIN' ? 'Administrador del Sistema' : 'Coordinación Académica');
  const password = process.env.BOOTSTRAP_COORDINACION_PASSWORD;

  if (!databaseUrl) throw new Error('Falta DATABASE_URL en el entorno.');
  if (!emailRaw || !password) {
    throw new Error(
      'Debe definir BOOTSTRAP_COORDINACION_EMAIL y BOOTSTRAP_COORDINACION_PASSWORD en el entorno.',
    );
  }
  if (rolCodigo !== 'COORDINADOR' && rolCodigo !== 'ADMIN') {
    throw new Error('BOOTSTRAP_ROL_SISTEMA debe ser COORDINADOR o ADMIN.');
  }

  const policyError = validatePasswordPolicy(password);
  if (policyError) throw new Error(`Contraseña inválida: ${policyError}`);

  const email = normalizeEmail(emailRaw);
  const prisma = createPrismaClient(databaseUrl);

  try {
    const rol = await prisma.rol.findFirst({
      where: { codigo: rolCodigo, ambito: 'SISTEMA', activo: true },
    });
    if (!rol) throw new Error(`No existe el rol de sistema "${rolCodigo}" en la tabla roles.`);

    const existente = await prisma.usuario.findUnique({
      where: { email },
      include: { rolSistema: true },
    });
    if (existente) {
      console.log(
        `La cuenta (${email}) ya existe con rol ${existente.rolSistema.codigo}. No se realizaron cambios.`,
      );
      return;
    }

    const passwordHash = await hashPassword(password);
    const created = await prisma.usuario.create({
      data: {
        email,
        nombreCompleto: nombre,
        rolSistemaId: rol.id,
        estado: 'ACTIVO',
        passwordHash,
        debeCambiarPassword: false,
      },
      select: {
        id: true,
        email: true,
        nombreCompleto: true,
        rolSistema: { select: { codigo: true, nombre: true } },
      },
    });

    console.log(`Cuenta inicial de ${rolCodigo} creada correctamente:`, created);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('Error en bootstrap:', err instanceof Error ? err.message : err);
  process.exit(1);
});
