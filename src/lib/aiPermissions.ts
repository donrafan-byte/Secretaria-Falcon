import type { OfficerAccessStatus, OfficerPrivilege } from '../types/operations';

/**
 * Política de acceso para funciones de Inteligencia Artificial / API de Gemini.
 *
 * Por defecto, todas las funciones, botones y módulos que invoquen la API de Gemini
 * (análisis con IA, generación de resúmenes, redacción de informes o asistencia inteligente)
 * permanecen ocultos y bloqueados para cualquier usuario que no tenga el rol explícito
 * de Administrador autorizado.
 */
export const AI_GEMINI_DEFAULT_ENABLED = false;

export interface AiPermissionContext {
  isCommandAdmin: boolean;
  accessStatus?: OfficerAccessStatus | 'loading' | 'unauthenticated';
  privilege?: OfficerPrivilege;
}

export class GeminiAdminRequiredError extends Error {
  readonly code = 'GEMINI_ADMIN_ONLY';

  constructor(
    message = 'Acceso denegado: las funciones de Inteligencia Artificial (API de Gemini) están restringidas exclusivamente al rol de Administrador.'
  ) {
    super(message);
    this.name = 'GeminiAdminRequiredError';
  }
}

/**
 * Determina si el usuario actual puede visualizar y ejecutar funciones de IA / API de Gemini.
 * Retorna `false` por defecto para operadores estándar, supervisores, solo consulta,
 * usuarios pendientes, expulsados o no autenticados.
 */
export function canAccessGeminiAi(ctx?: AiPermissionContext | null): boolean {
  if (!ctx) return AI_GEMINI_DEFAULT_ENABLED;
  return (
    ctx.isCommandAdmin === true &&
    ctx.accessStatus === 'autorizado' &&
    ctx.privilege === 'administrador'
  );
}

/**
 * Bloqueo en tiempo de ejecución previo a cualquier llamada a la API de Gemini.
 * Lanza `GeminiAdminRequiredError` si el usuario no es Administrador autorizado.
 */
export function assertGeminiAdminAccess(ctx?: AiPermissionContext | null): void {
  if (!canAccessGeminiAi(ctx)) {
    throw new GeminiAdminRequiredError();
  }
}

/**
 * Envuelve una operación asíncrona de IA/Gemini para garantizar que nunca se ejecute
 * sin verificación previa de privilegio de Administrador.
 */
export async function runWithGeminiAdminGuard<T>(
  ctx: AiPermissionContext | null | undefined,
  action: () => Promise<T>
): Promise<T> {
  assertGeminiAdminAccess(ctx);
  return action();
}
