const MESSAGES: Record<string, string> = {
  NOT_AUTHENTICATED: 'Debes iniciar sesión.',
  FORBIDDEN: 'No tienes permisos para realizar esta operación.',
  MISSING_FIELDS: 'Completa todos los campos obligatorios.',
  TEXT_TOO_LONG: 'El texto supera los 500 caracteres.',
  LAB_NOT_FOUND: 'El laboratorio seleccionado no existe.',
  INVALID_SLOT: 'El horario seleccionado no es válido.',
  PAST_DATE: 'Ese horario ya pasó. Elige otra fecha u otro bloque.',
  ALREADY_HELD: 'Esta reserva ya se realizó: no se puede cancelar ni mover.',
  INVALID_ATTENDEES: 'El número de asistentes debe ser mayor a cero.',
  CAPACITY_EXCEEDED: 'El número de asistentes supera la capacidad del laboratorio.',
  SLOT_UNAVAILABLE: 'El laboratorio no está disponible en ese horario.',
  CULTURAL_BLOCK: 'En el bloque cultural no se permiten clases ni exámenes. Elige otro horario u otro tipo de reserva.',
  TOO_MANY_PENDING: 'Tienes demasiadas solicitudes pendientes. Espera a que se revisen o cancela alguna.',
  REQUEST_NOT_FOUND: 'La solicitud no existe.',
  NOT_PENDING: 'La solicitud ya no está pendiente de revisión.',
  NOT_EDITABLE: 'Solo se pueden modificar solicitudes pendientes o aprobadas.',
  CONFLICT: 'No se puede confirmar: existe un conflicto con una reserva confirmada.',
  REASON_REQUIRED: 'Debes indicar el motivo.',
  NOT_CANCELLABLE: 'Esta solicitud no se puede cancelar.',
  DOCUMENT_REQUIRED: 'Este evento ocupa el bloque cultural: necesita el documento de autorización antes de aprobarse.',
  DOCUMENT_INVALID: 'No pudimos validar el documento. Vuelve a subirlo.',
  TOO_MANY_DOCUMENTS: 'La solicitud ya tiene el máximo de 3 documentos.',
  REQUESTER_NOT_FOUND: 'El solicitante no existe o su cuenta está desactivada.',
  SELF_CHANGE: 'No puedes quitarte el rol de administrador ni desactivar o eliminar tu propia cuenta.',
  USER_NOT_FOUND: 'El usuario no existe.',
  USER_HAS_RECORDS: 'Esta persona tiene reservas registradas. Desactiva la cuenta en lugar de eliminarla.',
  INVALID_RANGE: 'El rango de fechas no es válido.',
  INVALID_EMAIL: 'El correo no es válido.',
  EMAIL_EXISTS: 'Ya existe una cuenta con ese correo.',
  NOT_FOUND: 'El registro ya no existe. Actualiza la página.',
}
/** PostgreSQL constraint errors that a person can fix. */
const PG_MESSAGES: Record<string, string> = {
  '23505': 'Ya existe un registro con esos datos.',
  '23503': 'No se puede eliminar: otros registros lo están usando.',
  '23514': 'Algún dato no cumple el formato permitido.',
  '42501': MESSAGES.FORBIDDEN,
}

/** RPCs raise the bare code, so the match is exact ("CONFLICT" never captures another code). */
export const dbErrorCode = (message: string | undefined | null) => (message && Object.hasOwn(MESSAGES, message.trim()) ? message.trim() : null)

/** Map a database error to a user-facing Spanish message. Internal details never reach the browser. */
export function dbErrorMessage(message: string | undefined | null, pgCode?: string): string {
  const code = dbErrorCode(message)
  if (code) return MESSAGES[code]
  return (pgCode && PG_MESSAGES[pgCode]) || 'Ocurrió un error inesperado. Intenta nuevamente.'
}

export class DbError extends Error {
  constructor(message: string, readonly pgCode?: string) { super(message) }
}
/** Unwraps a Supabase result, turning its error into an exception. */
export function must<T>(result: { data: T; error: { message: string; code?: string } | null }): NonNullable<T> {
  if (result.error) throw new DbError(result.error.message, result.error.code)
  return result.data as NonNullable<T>
}
