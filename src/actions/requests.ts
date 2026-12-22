'use server'
import { requireRole, requireUser, STAFF } from '@/lib/auth'
import { runAction } from '@/lib/action'
import { DbError, must } from '@/lib/domain/errors'
import { isValidIsoDate } from '@/lib/domain/labels'
import { createClient } from '@/lib/supabase/server'
import { idSchema, reasonSchema, staffReservationSchema } from '@/lib/validation/management'
import { capacityError, reservationInputSchema } from '@/lib/validation/reservation'
import { getAvailability } from '@/services/availability'
import { getLab } from '@/services/labs'
import { cancelRequest, createRequest, listDocuments } from '@/services/requests'
import type { ActionResult, AvailabilityCell } from '@/types'

const BUCKET = 'request-documents'
const MAX_BYTES = 5 * 1024 * 1024

export async function createRequestAction(raw: unknown): Promise<ActionResult<{ id: string; code: string; status: string }>> {
  const parsed = reservationInputSchema.safeParse(raw)
  if (parsed.success) {
    await requireRole('professor')
    const lab = await getLab(await createClient(), parsed.data.labId)
    if (!lab) return { ok: false, error: 'El laboratorio seleccionado no existe.' }
    const error = capacityError(parsed.data.attendees, lab.capacity)
    if (error) return { ok: false, error, fieldErrors: { attendees: error } }
  }
  return runAction(['professor'], reservationInputSchema, raw, async (db, input) => {
    const { id, code, status } = await createRequest(db, input)
    return { id, code, status }
  })
}

export async function fetchAvailabilityAction(date: string): Promise<AvailabilityCell[]> {
  await requireUser()
  return isValidIsoDate(date) ? getAvailability(await createClient(), date) : []
}

/** The file travels through our server, so type, size and content are checked before storing it. */
export async function attachDocumentAction(requestId: string, form: FormData): Promise<ActionResult<undefined>> {
  await requireRole('professor')
  const file = form.get('file')
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: 'Selecciona un archivo PDF.' }
  if (file.size > MAX_BYTES) return { ok: false, error: 'El PDF supera los 5 MB.' }
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (new TextDecoder('latin1').decode(bytes.subarray(0, 5)) !== '%PDF-') return { ok: false, error: 'El archivo no es un PDF válido.' }
  return runAction(['professor'], idSchema, { id: requestId }, async (db, { id }, user) => {
    if ((await listDocuments(db, id)).length >= 3) throw new DbError('TOO_MANY_DOCUMENTS')
    const path = `${user.id}/${id}/${crypto.randomUUID()}.pdf`
    const upload = await db.storage.from(BUCKET).upload(path, bytes, { contentType: 'application/pdf' })
    if (upload.error) throw new DbError('DOCUMENT_INVALID')
    const name = file.name.replace(/[\u0000-\u001f<>:"/\\|?*]/g, '_').slice(-160) || 'documento.pdf'
    must(await db.rpc('attach_request_document', { p_request_id: id, p_path: path, p_file_name: name, p_size: file.size }))
    return undefined
  })
}
export async function cancelRequestAction(raw: unknown): Promise<ActionResult<undefined>> {
  return runAction(['professor'], idSchema, raw, async (db, { id }) => { await cancelRequest(db, id); return undefined })
}

// ---------------------------------------------------------------- staff
export async function approveRequestAction(raw: unknown): Promise<ActionResult<undefined>> {
  return runAction(STAFF, idSchema, raw, async (db, { id }) => { must(await db.rpc('approve_reservation_request', { p_request_id: id })); return undefined })
}
export async function rejectRequestAction(raw: unknown): Promise<ActionResult<undefined>> {
  return runAction(STAFF, reasonSchema, raw, async (db, { id, reason }) => { must(await db.rpc('reject_reservation_request', { p_request_id: id, p_reason: reason })); return undefined })
}
export async function requestJustificationAction(raw: unknown): Promise<ActionResult<undefined>> {
  return runAction(STAFF, reasonSchema, raw, async (db, { id, reason }) => { must(await db.rpc('request_justification', { p_request_id: id, p_note: reason })); return undefined })
}
export async function staffCancelAction(raw: unknown): Promise<ActionResult<undefined>> {
  return runAction(STAFF, reasonSchema, raw, async (db, { id, reason }) => { must(await db.rpc('staff_cancel_reservation', { p_request_id: id, p_reason: reason })); return undefined })
}
export async function staffSaveReservationAction(raw: unknown): Promise<ActionResult<{ id: string; code: string }>> {
  return runAction(STAFF, staffReservationSchema, raw, async (db, r) => {
    const row = must(await db.rpc('staff_save_reservation', {
      p_id: r.id ?? null, p_requester: r.requester, p_lab_id: r.labId, p_date: r.date, p_slot_id: r.slotId,
      p_type: r.type, p_attendees: r.attendees, p_reason: r.reason,
    })) as { id: string; code: string }
    return { id: row.id, code: row.code }
  })
}
export async function deleteReservationAction(raw: unknown): Promise<ActionResult<undefined>> {
  return runAction(['admin'], idSchema, raw, async (db, { id }) => {
    const paths = (await listDocuments(db, id)).map((d) => d.path)
    must(await db.rpc('admin_delete_reservation', { p_request_id: id }))
    if (paths.length) {
      const { error } = await db.storage.from(BUCKET).remove(paths)
      if (error) console.error('Orphan documents left in storage', paths.length)
    }
    return undefined
  })
}
