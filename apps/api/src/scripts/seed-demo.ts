import 'dotenv/config';
import { createPrismaClient } from '../prisma/prisma.service';
import { hashPassword, validatePasswordPolicy } from '../common/security/password';

/**
 * Carga datos FICTICIOS mínimos para probar el flujo de la Etapa 1:
 *  - 1 periodo abierto (2026-2)
 *  - 3 fichas ficticias (2900001, 2900002, 2900003)
 *  - 2 instructores ficticios (contraseña tomada de DEMO_INSTRUCTOR_PASSWORD)
 *  - Asignaciones (vocero y transversal)
 *  - 1 registro de juicio evaluativo en borrador con URL HTTPS de ejemplo
 *    (las demás fichas quedan sin diligenciar para verificar que el dashboard
 *    distinga "sin diligenciar" de 0).
 *
 * No incluye datos reales de instructores ni aprendices.
 */
async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  const demoPassword = process.env.DEMO_INSTRUCTOR_PASSWORD;

  if (!databaseUrl) throw new Error('Falta DATABASE_URL en el entorno.');
  if (!demoPassword) {
    throw new Error('Debe definir DEMO_INSTRUCTOR_PASSWORD en el entorno para ejecutar seed:demo.');
  }
  const policyError = validatePasswordPolicy(demoPassword);
  if (policyError) throw new Error(`DEMO_INSTRUCTOR_PASSWORD inválida: ${policyError}`);

  const prisma = createPrismaClient(databaseUrl);

  try {
    const periodo = await prisma.periodoReporte.upsert({
      where: { codigo: '2026-2' },
      create: {
        codigo: '2026-2',
        nombre: 'Segundo semestre 2026 (Demo)',
        fechaInicio: new Date('2026-07-01T00:00:00Z'),
        fechaFin: new Date('2026-12-15T00:00:00Z'),
        estado: 'ABIERTO',
      },
      update: {},
    });

    const fichasData = [
      {
        numero: '2900001',
        programaFormacion: 'Análisis y Desarrollo de Software',
        nivelFormacion: 'Tecnólogo',
        jornada: 'Diurna',
        sede: 'Sede Demo Norte',
      },
      {
        numero: '2900002',
        programaFormacion: 'Gestión Administrativa',
        nivelFormacion: 'Tecnólogo',
        jornada: 'Nocturna',
        sede: 'Sede Demo Centro',
      },
      {
        numero: '2900003',
        programaFormacion: 'Sistemas Teleinformáticos',
        nivelFormacion: 'Técnico',
        jornada: 'Mixta',
        sede: 'Sede Demo Norte',
      },
    ];

    const fichas = [];
    for (const f of fichasData) {
      fichas.push(await prisma.ficha.upsert({ where: { numero: f.numero }, create: f, update: {} }));
    }

    const passwordHash = await hashPassword(demoPassword);

    const [rolInstructor, rolVocero, rolTransversal, rolComplementario, rolEtapaProd] = await Promise.all([
      prisma.rol.findFirstOrThrow({ where: { codigo: 'INSTRUCTOR', ambito: 'SISTEMA' } }),
      prisma.rol.findFirstOrThrow({ where: { codigo: 'VOCERO', ambito: 'FICHA' } }),
      prisma.rol.findFirstOrThrow({ where: { codigo: 'TRANSVERSAL', ambito: 'FICHA' } }),
      prisma.rol.findFirstOrThrow({ where: { codigo: 'COMPLEMENTARIO', ambito: 'FICHA' } }),
      prisma.rol.findFirstOrThrow({ where: { codigo: 'ETAPA_PRODUCTIVA', ambito: 'FICHA' } }),
    ]);

    const inst1 = await prisma.usuario.upsert({
      where: { email: 'instructor.demo1@example.com' },
      create: {
        email: 'instructor.demo1@example.com',
        nombreCompleto: 'Andrea Martínez (Demo)',
        rolSistemaId: rolInstructor.id,
        estado: 'ACTIVO',
        passwordHash,
        debeCambiarPassword: false,
        perfilInstructor: {
          create: {
            tipoDocumento: 'CC',
            numeroDocumento: '1000000001',
            areaFormacion: 'Teleinformática',
          },
        },
      },
      update: {},
    });

    const inst2 = await prisma.usuario.upsert({
      where: { email: 'instructor.demo2@example.com' },
      create: {
        email: 'instructor.demo2@example.com',
        nombreCompleto: 'Carlos Rojas (Demo)',
        rolSistemaId: rolInstructor.id,
        estado: 'ACTIVO',
        passwordHash,
        debeCambiarPassword: false,
        perfilInstructor: {
          create: {
            tipoDocumento: 'CC',
            numeroDocumento: '1000000002',
            areaFormacion: 'Gestión y Transversales',
          },
        },
      },
      update: {},
    });

    const asignaciones = [
      { usuarioId: inst1.id, fichaId: fichas[0].id, periodoId: periodo.id, rolId: rolVocero.id },
      { usuarioId: inst1.id, fichaId: fichas[1].id, periodoId: periodo.id, rolId: rolTransversal.id },
      { usuarioId: inst2.id, fichaId: fichas[1].id, periodoId: periodo.id, rolId: rolVocero.id },
      { usuarioId: inst2.id, fichaId: fichas[2].id, periodoId: periodo.id, rolId: rolComplementario.id },
      { usuarioId: inst1.id, fichaId: fichas[2].id, periodoId: periodo.id, rolId: rolEtapaProd.id },
    ];

    for (const a of asignaciones) {
      await prisma.asignacionFicha.upsert({
        where: {
          usuarioId_fichaId_periodoId_rolId: {
            usuarioId: a.usuarioId,
            fichaId: a.fichaId,
            periodoId: a.periodoId,
            rolId: a.rolId,
          },
        },
        create: a,
        update: { activa: true },
      });
    }

    // Solo la primera ficha tiene un borrador inicial; las otras 2 quedan SIN DILIGENCIAR.
    const juicioDemo = await prisma.juicioEvaluativo.upsert({
      where: { fichaId_periodoId: { fichaId: fichas[0].id, periodoId: periodo.id } },
      create: {
        fichaId: fichas[0].id,
        periodoId: periodo.id,
        fechaCorte: new Date('2026-11-20T00:00:00Z'),
        cantidadEvaluados: 25,
        cantidadJuiciosCompletos: 20,
        cantidadJuiciosPendientes: 5,
        observaciones: 'Registro ficticio de demostración para Etapa 1.',
        estado: 'BORRADOR',
        registradoPorId: inst1.id,
        actualizadoPorId: inst1.id,
      },
      update: {},
    });

    const soporteExiste = await prisma.vinculoSoporte.findFirst({
      where: { juicioEvaluativoId: juicioDemo.id, vigente: true },
    });
    if (!soporteExiste) {
      await prisma.vinculoSoporte.create({
        data: {
          url: 'https://onedrive.live.com/ejemplo-soporte-ficha-2900001',
          tipoSoporte: 'REPORTE_JUICIOS_SOFIA',
          descripcion: 'Vínculo de ejemplo (reemplazar por URL real de OneDrive institucional)',
          periodoId: periodo.id,
          fichaId: fichas[0].id,
          juicioEvaluativoId: juicioDemo.id,
          vigente: true,
          estado: 'PENDIENTE',
          registradoPorId: inst1.id,
        },
      });
    }

    console.log('Datos ficticios de demostración cargados correctamente:');
    console.log('- Periodo:', periodo.codigo);
    console.log('- Fichas:', fichas.map((f) => f.numero).join(', '));
    console.log('- Instructores demo:', inst1.email, 'y', inst2.email);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('Error en seed:demo:', err instanceof Error ? err.message : err);
  process.exit(1);
});
