import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeDocumento, normalizeEmail, validateSupportUrl } from './normalize';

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
});
