import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { normalizeDocumento, normalizeEmail, normalizeText } from '../../common/utils/normalize';
import type { AuthUser } from '../../common/auth/auth.decorators';
import type { FilaImportacionInstructorDto } from './usuarios.dto';

export type ResultadoFila =
  | { fila: number; accion: 'CREAR'; email: string; numeroDocumento: string; nombreCompleto: string }
  | { fila: number; accion: 'OMITIR_EXISTENTE'; email: string; numeroDocumento: string; motivo: string; usuarioId: string }
  | { fila: number; accion: 'CONFLICTO'; email: string; numeroDocumento: string; motivo: string }
  | { fila: number; accion: 'ERROR'; motivo: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Importación SUPERVISADA del listado de instructores (preparada para la
 * etapa del lector de Excel). Recibe filas ya estructuradas (JSON), nunca
 * archivos. Flujo: previsualizar → coordinación revisa → aplicar.
 *
 * Reglas anti-duplicados (por correo y por número de documento):
 *  - Coincide correo Y documento con el mismo usuario → OMITIR_EXISTENTE.
 *  - Coincide solo uno, o apuntan a usuarios distintos → CONFLICTO (revisión manual).
 *  - Repetido dentro del mismo lote → CONFLICTO.
 * Las cuentas importadas se crean SIN contraseña: no pueden iniciar sesión
 * hasta que coordinación asigne una contraseña temporal.
 */
@Injectable()
export class ImportacionInstructoresService {
  constructor(private readonly prisma: PrismaService) {}

  async previsualizar(filas: FilaImportacionInstructorDto[]): Promise<{ resumen: Record<string, number>; filas: ResultadoFila[] }> {
    const normalizadas = filas.map((f, i) => ({
      fila: i + 1,
      nombreCompleto: f.nombreCompleto?.trim() ?? '',
      email: normalizeEmail(f.email ?? ''),
      tipoDocumento: f.tipoDocumento,
      numeroDocumento: normalizeDocumento(f.numeroDocumento ?? ''),
    }));

    const emails = normalizadas.map((f) => f.email).filter(Boolean);
    const docs = normalizadas.map((f) => f.numeroDocumento).filter(Boolean);
    const [porEmail, porDoc] = await Promise.all([
      this.prisma.usuario.findMany({ where: { email: { in: emails } }, select: { id: true, email: true } }),
      this.prisma.perfilInstructor.findMany({
        where: { numeroDocumento: { in: docs } },
        select: { usuarioId: true, numeroDocumento: true },
      }),
    ]);
    const emailMap = new Map(porEmail.map((u) => [u.email, u.id]));
    const docMap = new Map(porDoc.map((p) => [p.numeroDocumento, p.usuarioId]));

    const vistosEmail = new Map<string, number>();
    const vistosDoc = new Map<string, number>();
    const resultado: ResultadoFila[] = [];

    for (const f of normalizadas) {
      if (f.nombreCompleto.length < 3) {
        resultado.push({ fila: f.fila, accion: 'ERROR', motivo: 'Nombre incompleto.' });
        continue;
      }
      if (!EMAIL_RE.test(f.email)) {
        resultado.push({ fila: f.fila, accion: 'ERROR', motivo: 'Correo inválido.' });
        continue;
      }
      if (!/^[0-9A-Z]{4,20}$/.test(f.numeroDocumento)) {
        resultado.push({ fila: f.fila, accion: 'ERROR', motivo: 'Número de documento inválido.' });
        continue;
      }
      const dupEmail = vistosEmail.get(f.email);
      const dupDoc = vistosDoc.get(f.numeroDocumento);
      if (dupEmail || dupDoc) {
        resultado.push({
          fila: f.fila,
          accion: 'CONFLICTO',
          email: f.email,
          numeroDocumento: f.numeroDocumento,
          motivo: `Duplicado dentro del lote (fila ${dupEmail ?? dupDoc}).`,
        });
        continue;
      }
      vistosEmail.set(f.email, f.fila);
      vistosDoc.set(f.numeroDocumento, f.fila);

      const idPorEmail = emailMap.get(f.email);
      const idPorDoc = docMap.get(f.numeroDocumento);
      if (idPorEmail && idPorDoc && idPorEmail === idPorDoc) {
        resultado.push({
          fila: f.fila,
          accion: 'OMITIR_EXISTENTE',
          email: f.email,
          numeroDocumento: f.numeroDocumento,
          motivo: 'El instructor ya existe.',
          usuarioId: idPorEmail,
        });
      } else if (idPorEmail || idPorDoc) {
        resultado.push({
          fila: f.fila,
          accion: 'CONFLICTO',
          email: f.email,
          numeroDocumento: f.numeroDocumento,
          motivo: idPorEmail && idPorDoc
            ? 'El correo y el documento pertenecen a cuentas distintas.'
            : idPorEmail
              ? 'El correo ya existe con otro documento.'
              : 'El documento ya existe con otro correo.',
        });
      } else {
        resultado.push({
          fila: f.fila,
          accion: 'CREAR',
          email: f.email,
          numeroDocumento: f.numeroDocumento,
          nombreCompleto: f.nombreCompleto,
        });
      }
    }

    const resumen: Record<string, number> = { CREAR: 0, OMITIR_EXISTENTE: 0, CONFLICTO: 0, ERROR: 0 };
    for (const r of resultado) resumen[r.accion]++;
    return { resumen, filas: resultado };
  }

  /** Aplica solo las filas CREAR (recalculadas en el momento) dentro de una transacción. */
  async aplicar(actor: AuthUser, filas: FilaImportacionInstructorDto[]) {
    const vista = await this.previsualizar(filas);
    const crear = vista.filas.filter((r) => r.accion === 'CREAR');
    const creados = await this.prisma.$transaction(async (tx) => {
      const rolInstructor = await tx.rol.findFirstOrThrow({
        where: { codigo: 'INSTRUCTOR', ambito: 'SISTEMA', activo: true },
      });
      const ids: string[] = [];
      for (const r of crear) {
        const original = filas[r.fila - 1];
        const u = await tx.usuario.create({
          data: {
            email: r.email,
            nombreCompleto: r.nombreCompleto,
            rolSistemaId: rolInstructor.id,
            passwordHash: null,
            debeCambiarPassword: true,
            creadoPorId: actor.id,
            perfilInstructor: {
              create: {
                tipoDocumento: original.tipoDocumento,
                numeroDocumento: r.numeroDocumento,
                telefono: normalizeText(original.telefono),
                areaFormacion: normalizeText(original.areaFormacion),
              },
            },
          },
          select: { id: true },
        });
        ids.push(u.id);
      }
      return ids;
    });
    return { ...vista, creados: creados.length };
  }
}
