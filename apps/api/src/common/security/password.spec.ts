import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, validatePasswordPolicy, verifyPassword } from './password';

describe('password security', () => {
  it('genera hash scrypt verificable y rechaza contraseñas incorrectas', async () => {
    const hash = await hashPassword('ClaveSegura2026');
    assert.equal(hash.startsWith('scrypt$'), true);
    assert.equal(await verifyPassword('ClaveSegura2026', hash), true);
    assert.equal(await verifyPassword('OtraClave2026', hash), false);
    assert.equal(await verifyPassword('ClaveSegura2026', null), false);
  });

  it('valida la política mínima de contraseñas', () => {
    assert.notEqual(validatePasswordPolicy('corta1'), null);
    assert.notEqual(validatePasswordPolicy('sololetrassinnum'), null);
    assert.notEqual(validatePasswordPolicy('123456789012'), null);
    assert.equal(validatePasswordPolicy('SenaSeguro2026'), null);
  });
});
