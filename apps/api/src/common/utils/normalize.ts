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

function keyNormalizada(value: string): string {
  return value
    .trim()
    .replace(/´/g, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .toUpperCase();
}

const CONECTORES_ES = new Set(['de', 'del', 'en', 'y', 'e', 'la', 'las', 'el', 'los', 'a', 'para', 'por', 'con']);

function toTitleCaseEs(raw: string): string {
  const words = raw.trim().replace(/\s+/g, ' ').split(' ');
  return words
    .map((w, i) => {
      const lower = w.toLocaleLowerCase('es-CO');
      if (i > 0 && CONECTORES_ES.has(lower)) return lower;
      return lower.charAt(0).toLocaleUpperCase('es-CO') + lower.slice(1);
    })
    .join(' ');
}

const NIVEL_CANONICO: Record<string, string> = {
  TECNOLOGO: 'Tecnólogo',
  TECNICO: 'Técnico',
  'TECNICO OFERTA CERRADA': 'Técnico (Oferta cerrada)',
  ESPECIALIZACION: 'Especialización Tecnológica',
  'ESPECIALIZACION TECNOLOGICA': 'Especialización Tecnológica',
  AUXILIAR: 'Auxiliar',
  OPERARIO: 'Operario',
};

/** Normaliza el nivel de formación (ej. "TECNOLOGO" / "Tecnòlogo" -> "Tecnólogo"). */
export function normalizarNivelFormacion(raw: string | null | undefined): string | null {
  const clean = normalizeText(raw);
  if (!clean) return null;
  const key = keyNormalizada(clean);
  return NIVEL_CANONICO[key] ?? toTitleCaseEs(clean);
}

const PROGRAMA_CANONICO: Record<string, string> = {
  'ANALISIS Y DESARROLLO DE SOFTWARE': 'Análisis y Desarrollo de Software',
  'ASESORIA COMERCIAL': 'Asesoría Comercial',
  'CONTABILIZACION DE OPERACIONES COMERCIALES Y FINANCIERAS':
    'Contabilización de Operaciones Comerciales y Financieras',
  'COORDINACION DE PROCESOS LOGISTICOS': 'Coordinación de Procesos Logísticos',
  'COORDINACION EN PROCESOS LOGISTICOS': 'Coordinación de Procesos Logísticos',
  'DESARROLLO PUBLICITARIO': 'Desarrollo Publicitario',
  'EMPRENDIMIENTO Y FOMENTO EMPRESARIAL': 'Emprendimiento y Fomento Empresarial',
  'GESTION AGROEMPRESARIAL': 'Gestión Agroempresarial',
  'GESTION CONTABLE DE INFORMACION FINANCIERA': 'Gestión Contable y de Información Financiera',
  'GESTION CONTABLE Y DE INFORMACION': 'Gestión Contable y de Información Financiera',
  'GESTION CONTABLE Y DE INFORMACION FINANCIERA': 'Gestión Contable y de Información Financiera',
  'GESTION DEL DLLO ADMINITRATIVO E INNOVACION': 'Gestión del Desarrollo Administrativo e Innovación',
  'GESTION DEL DLLON ADMINISTRATIVO E INNOVACION': 'Gestión del Desarrollo Administrativo e Innovación',
  'GESTION DEL DESARROLLO ADMINISTRATIVO E INNOVACION': 'Gestión del Desarrollo Administrativo e Innovación',
  'GESTION INTEGRAL DEL TRANSPORTE': 'Gestión Integral del Transporte',
  'OPERACIONES DE COMERCIO EXTERIOR': 'Operaciones de Comercio Exterior',
  'VENTA DE PRODUCTOS EN LINEA': 'Venta de Productos en Línea',
};

/** Normaliza el nombre del programa de formación SENA (ortografía, tildes y capitalización). */
export function normalizarProgramaFormacion(raw: string): string {
  const clean = raw.trim().replace(/\s+/g, ' ');
  const key = keyNormalizada(clean);
  return PROGRAMA_CANONICO[key] ?? toTitleCaseEs(clean);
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
