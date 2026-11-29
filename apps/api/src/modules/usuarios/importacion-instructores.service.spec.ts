import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ImportacionInstructoresService } from './importacion-instructores.service';

describe('ImportacionInstructoresService', () => {
  it('clasifica CREAR, OMITIR_EXISTENTE, CONFLICTO y ERROR evitando duplicados por correo/documento', async () => {
    const prismaMock = {
      usuario: {
        findMany: async () => [
          { id: 'u-1', email: 'existente@example.com' },
          { id: 'u-2', email: 'correo.ocupado@example.com' },
        ],
      },
      perfilInstructor: {
        findMany: async () => [
          { usuarioId: 'u-1', numeroDocumento: '1000000001' },
          { usuarioId: 'u-3', numeroDocumento: '3000000003' },
        ],
      },
    };

    const svc = new ImportacionInstructoresService(prismaMock as never);
    const res = await svc.previsualizar([
      {
        nombreCompleto: 'Nuevo Instructor',
        email: 'nuevo@example.com',
        tipoDocumento: 'CC',
        numeroDocumento: '9.000.000-1',
      },
      {
        nombreCompleto: 'Ya Existe',
        email: 'EXISTENTE@example.com',
        tipoDocumento: 'CC',
        numeroDocumento: '1000000001',
      },
      {
        nombreCompleto: 'Conflicto Correo',
        email: 'correo.ocupado@example.com',
        tipoDocumento: 'CC',
        numeroDocumento: '8888888888',
      },
      {
        nombreCompleto: 'Duplicado En Lote',
        email: 'nuevo@example.com',
        tipoDocumento: 'CC',
        numeroDocumento: '7777777777',
      },
      {
        nombreCompleto: 'Ok',
        email: 'mal-correo',
        tipoDocumento: 'CC',
        numeroDocumento: '6666666666',
      },
    ]);

    assert.deepEqual(res.resumen, {
      CREAR: 1,
      OMITIR_EXISTENTE: 1,
      CONFLICTO: 2,
      ERROR: 1,
    });
    assert.equal(res.filas[0].accion, 'CREAR');
    assert.equal(res.filas[1].accion, 'OMITIR_EXISTENTE');
  });
});
