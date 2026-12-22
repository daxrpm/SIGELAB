import type { SupabaseClient } from '@supabase/supabase-js'
import { must } from '@/lib/domain/errors'
import type { AppNotification, RequestDocument, RequestStatus, RequestWithLab, StatusHistoryEntry } from '@/types'
import type { ReservationInput } from '@/lib/validation/reservation'

const SELECT = 'id, code, requester_id, lab_id, date, slot_id, reservation_type, attendees, reason, status, rejection_reason, reviewed_at, created_at, justification_note'
export const MY_REQUESTS_PAGE = 24

/** Not a join with labs: RLS would hide the laboratory of a reservation when it stops being visible. */
async function withLabs(db: SupabaseClient, rows: Omit<RequestWithLab, 'lab'>[]): Promise<RequestWithLab[]> {
  if (!rows.length) return []
  const labs = new Map((must(await db.rpc('list_my_labs')) as RequestWithLab['lab'][]).map((l) => [l.id, l]))
  return rows.flatMap((r) => { const lab = labs.get(r.lab_id); return lab ? [{ ...r, lab }] : [] })
}

export async function createRequest(db: SupabaseClient, input: ReservationInput) {
  return must(await db.rpc('create_reservation_request', {
    p_lab_id: input.labId, p_date: input.date, p_slot_id: input.slotId,
    p_type: input.type, p_attendees: input.attendees, p_reason: input.reason,
  })) as { id: string; code: string; status: RequestStatus }
}

export async function listMyRequests(db: SupabaseClient, userId: string, status: RequestStatus | undefined, page: number) {
  let q = db.from('reservation_requests').select(SELECT).eq('requester_id', userId).order('created_at', { ascending: false }).order('id')
  if (status) q = q.eq('status', status)
  return withLabs(db, must(await q.range((page - 1) * MY_REQUESTS_PAGE, page * MY_REQUESTS_PAGE - 1)) as Omit<RequestWithLab, 'lab'>[])
}
export async function countMyRequests(db: SupabaseClient, userId: string): Promise<Record<RequestStatus, number>> {
  const counts = { pending: 0, approved: 0, rejected: 0, cancelled: 0 }
  await Promise.all((Object.keys(counts) as RequestStatus[]).map(async (status) => {
    const { count, error } = await db.from('reservation_requests').select('id', { count: 'exact', head: true }).eq('requester_id', userId).eq('status', status)
    if (error) throw new Error(error.message)
    counts[status] = count ?? 0
  }))
  return counts
}
export async function listUpcoming(db: SupabaseClient, userId: string, today: string): Promise<RequestWithLab[]> {
  return withLabs(db, must(await db.from('reservation_requests').select(SELECT).eq('requester_id', userId).eq('status', 'approved')
    .gte('date', today).order('date').order('slot_id').limit(3)) as Omit<RequestWithLab, 'lab'>[])
}

/** Returns null when the request does not exist OR belongs to someone else (RLS hides it). */
export async function getRequestDetail(db: SupabaseClient, id: string) {
  const { data, error } = await db.from('reservation_requests').select(SELECT).eq('id', id).maybeSingle()
  if (error || !data) return null
  const [[request], history, documents] = await Promise.all([withLabs(db, [data as Omit<RequestWithLab, 'lab'>]), listHistory(db, id), listDocuments(db, id)])
  if (!request) return null // someone else's
  return { request, history, documents }
}
export async function listHistory(db: SupabaseClient, id: string): Promise<StatusHistoryEntry[]> {
  return must(await db.from('request_status_history').select('id, from_status, to_status, reason, changed_at').eq('request_id', id).order('changed_at')) as StatusHistoryEntry[]
}
export async function listDocuments(db: SupabaseClient, id: string): Promise<RequestDocument[]> {
  return must(await db.from('request_documents').select('id, request_id, path, file_name, size_bytes, created_at').eq('request_id', id).order('created_at')) as RequestDocument[]
}
export async function cancelRequest(db: SupabaseClient, id: string) {
  must(await db.rpc('cancel_reservation_request', { p_request_id: id }))
}

const NOTIFICATION = 'id, request_id, kind, message, read, created_at'
export async function listNotifications(db: SupabaseClient, page = 1): Promise<AppNotification[]> {
  return must(await db.from('notifications').select(NOTIFICATION).order('created_at', { ascending: false }).order('id', { ascending: false }).range((page - 1) * 30, page * 30)) as AppNotification[]
}
/** Decisions and reminders that deserve a dialog, not only a badge. Also creates the reminders that are due. */
export async function listDueNotices(db: SupabaseClient): Promise<AppNotification[]> {
  must(await db.rpc('ensure_reminders'))
  return must(await db.from('notifications').select(NOTIFICATION).eq('read', false)
    .in('kind', ['approved', 'rejected', 'cancelled', 'changed', 'justification', 'reminder'])
    .order('created_at', { ascending: false }).limit(5)) as AppNotification[]
}
export async function unreadCount(db: SupabaseClient): Promise<number> {
  const { count, error } = await db.from('notifications').select('id', { count: 'exact', head: true }).eq('read', false)
  if (error) throw new Error(error.message)
  return count ?? 0
}
export async function markNotificationsRead(db: SupabaseClient, ids: string[]) {
  if (!ids.length) return
  const { error } = await db.from('notifications').update({ read: true }).in('id', ids).eq('read', false)
  if (error) throw new Error(error.message)
}
