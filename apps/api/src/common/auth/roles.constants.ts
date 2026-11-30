/**
 * Códigos canónicos de la tabla `roles`.
 * La autorización siempre verifica estos códigos (nunca solo IDs o etiquetas).
 */
export const ROLES_SISTEMA = ['ADMIN', 'COORDINADOR', 'INSTRUCTOR'] as const;
export type CodigoRolSistema = (typeof ROLES_SISTEMA)[number];

export const ROLES_FICHA = [
  'VOCERO',
  'TRANSVERSAL',
  'COMPLEMENTARIO',
  'ETAPA_PRODUCTIVA',
] as const;
export type CodigoRolFicha = (typeof ROLES_FICHA)[number];

/** Roles con acceso al panel de coordinación y revisión de soportes. */
export const ROLES_GESTION: CodigoRolSistema[] = ['ADMIN', 'COORDINADOR'];

export function isGestionRole(rol: string): boolean {
  return rol === 'ADMIN' || rol === 'COORDINADOR';
}
