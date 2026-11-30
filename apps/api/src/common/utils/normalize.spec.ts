import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizarNivelFormacion,
  normalizarProgramaFormacion,
  normalizeDocumento,
  normalizeEmail,
  validateSupportUrl,
} from './normalize';

describe('normalize & validateSupportUrl', () => {
  it('normaliza correos y documentos', () => {
    assert.equal(normalizeEmail('  Instructor.SENA@Example.COM '), 'instructor.sena@example.com');
    assert.equal(normalizeDocumento(' 1.023.456-789 '), '1023456789');
  });

  it('acepta solo URLs HTTPS válidas sin credenciales ni espacios', () => {
    assert.deepEqual(validateSupportUrl('https://sena4-my.sharepoint.com/:x:/g/personal/doc'), {
      ok: true,
      url: 'https://sena4-my.sharepoint.com/:x:/g/personal/doc',
    });
    assert.equal(validateSupportUrl('http://onedrive.live.com/archivo').ok, false);
    assert.equal(validateSupportUrl('javascript:alert(1)').ok, false);
    assert.equal(validateSupportUrl('https://user:pass@onedrive.live.com/archivo').ok, false);
    assert.equal(validateSupportUrl('https://onedrive.live.com/con espacio').ok, false);
    assert.equal(validateSupportUrl('https://localhost/archivo').ok, false);
  });

  it('normaliza niveles y programas de formación SENA', () => {
    assert.equal(normalizarNivelFormacion('TECNOLOGO'), 'Tecnólogo');
    assert.equal(normalizarNivelFormacion('Tecnòlogo'), 'Tecnólogo');
    assert.equal(normalizarNivelFormacion('TECNICO'), 'Técnico');
    assert.equal(normalizarNivelFormacion('TECNICO OFERTA CERRADA'), 'Técnico (Oferta cerrada)');
    assert.equal(
      normalizarProgramaFormacion('COORDINACION DE PROCESOS LOGISTICOS'),
      'Coordinación de Procesos Logísticos',
    );
    assert.equal(
      normalizarProgramaFormacion('GESTION DEL DLLON ADMINISTRATIVO E INNOVACI´ON'),
      'Gestión del Desarrollo Administrativo e Innovación',
    );
  });
});
