type ParsedQr = { ok: true; code: string } | { ok: false; error: string }

const LAB_CODE = /^LAB-\d{2,3}$/
export const isLabCode = (value: string) => LAB_CODE.test(value)
/** Printed QRs hold this public address, so any phone camera opens it without the app or an account. */
export const labUrl = (origin: string, code: string) => `${origin}/laboratories/${code}`

/** Accepts the public URL and the text codes already printed (LABFIS and the former SIGELAB prefix). */
export function parseLabQr(value: unknown): ParsedQr {
  const invalid: ParsedQr = { ok: false, error: 'Este QR no pertenece a un laboratorio de LABFIS.' }
  if (typeof value !== 'string' || value.length > 200) return invalid
  const text = value.trim()
  const code = /^(?:LABFIS|SIGELAB):LAB:(LAB-\d{2,3})$/.exec(text)?.[1] ?? /^https?:\/\/[^/?#\s]+\/laboratories\/(LAB-\d{2,3})$/.exec(text)?.[1]
  // Only the code is used: the scanner never navigates to the scanned address.
  return code && !/^LAB-0+$/.test(code) ? { ok: true, code } : invalid
}

export function cameraErrorMessage(error: unknown): string {
  const name = typeof error === 'object' && error !== null && 'name' in error ? error.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'Necesitamos tu permiso para usar la cámara. Actívalo en el navegador o sube una imagen del QR.'
  if (name === 'NotFoundError') return 'No encontramos una cámara en este dispositivo. Puedes subir una imagen del QR.'
  if (name === 'NotReadableError') return 'La cámara está siendo utilizada por otra aplicación. Ciérrala e inténtalo de nuevo.'
  return 'No pudimos abrir la cámara. Reintenta o sube una imagen del QR.'
}
