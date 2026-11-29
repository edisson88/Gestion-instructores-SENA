/** Normalizaciones compartidas para evitar duplicados por formato. */

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Documento: sin espacios, puntos ni guiones; letras en mayúscula. */
export function normalizeDocumento(doc: string): string {
  return doc.replace(/[\s.\-]/g, '').toUpperCase();
}

export function normalizeText(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null;
  const t = value.trim();
  return t.length ? t : null;
}

/**
 * Valida un vínculo de soporte: debe ser una URL absoluta HTTPS, sin
 * credenciales embebidas. No se restringe el dominio porque los enlaces de
 * OneDrive/SharePoint institucional varían (p. ej. *.sharepoint.com, 1drv.ms).
 */
export function validateSupportUrl(raw: string): { ok: true; url: string } | { ok: false; reason: string } {
  if (typeof raw !== 'string' || !raw.trim()) return { ok: false, reason: 'La URL es obligatoria.' };
  const value = raw.trim();
  if (value.length > 2048) return { ok: false, reason: 'La URL supera 2048 caracteres.' };
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return { ok: false, reason: 'La URL no es válida.' };
  }
  if (parsed.protocol !== 'https:') return { ok: false, reason: 'La URL debe usar HTTPS.' };
  if (parsed.username || parsed.password)
    return { ok: false, reason: 'La URL no debe contener usuario ni contraseña.' };
  if (!parsed.hostname.includes('.')) return { ok: false, reason: 'El dominio de la URL no es válido.' };
  if (/\s/.test(value)) return { ok: false, reason: 'La URL no debe contener espacios.' };
  return { ok: true, url: value };
}
