import type { SupabaseClient } from '@supabase/supabase-js'
import { must } from '@/lib/domain/errors'
import type { AdminReservation, AuditEntry, Career, LabBlock, ManagedUser, RequestStatus, ReservationPage, Subject, UsageRow } from '@/types'

export interface ReservationSearch {
  id?: string; lab?: string; status?: RequestStatus; conflicts?: boolean; q?: string
  scope?: 'all' | 'soon' | 'upcoming'; newestFirst?: boolean; page?: number; size?: number
}
/** Filtered, counted and paged by the database: the page never loads the whole history. */
export async function searchReservations(db: SupabaseClient, s: ReservationSearch): Promise<ReservationPage> {
  return must(await db.rpc('search_reservations', {
    p_id: s.id ?? null, p_lab: s.lab ?? null, p_status: s.status ?? null, p_conflicts: s.conflicts ?? false, p_q: s.q || null,
    p_scope: s.scope ?? 'all', p_newest_first: s.newestFirst ?? false, p_page: s.page ?? 1, p_size: s.size ?? 24,
  })) as ReservationPage
}
export async function getReservation(db: SupabaseClient, id: string): Promise<AdminReservation | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  return (await searchReservations(db, { id, size: 1 })).rows[0] ?? null
}
export async function usageReport(db: SupabaseClient, from: string, to: string): Promise<UsageRow[]> {
  return must(await db.rpc('usage_report', { p_from: from, p_to: to })) as UsageRow[]
}
export async function listProfessors(db: SupabaseClient) {
  return must(await db.rpc('list_professors')) as { id: string; full_name: string; email: string }[]
}
export async function listCareers(db: SupabaseClient): Promise<Career[]> {
  return must(await db.from('careers').select('id, code, name').order('name')) as Career[]
}
export async function listSubjects(db: SupabaseClient, careerId?: string): Promise<Subject[]> {
  let q = db.from('subjects').select('id, career_id, code, name, semester').order('semester', { nullsFirst: false }).order('name')
  if (careerId) q = q.eq('career_id', careerId)
  return must(await q) as Subject[]
}
export const BLOCKS_SHOWN = 1000
export async function listBlocks(db: SupabaseClient, from: string): Promise<LabBlock[]> {
  return must(await db.from('lab_unavailability').select('lab_id, date, slot_id, reason').gte('date', from).order('date').order('slot_id').limit(BLOCKS_SHOWN)) as LabBlock[]
}
export async function listUsers(db: SupabaseClient): Promise<ManagedUser[]> {
  return must(await db.rpc('admin_list_users')) as ManagedUser[]
}
export const AUDIT_PAGE = 40
export async function listAudit(db: SupabaseClient, page: number, entity?: string): Promise<AuditEntry[]> {
  let q = db.from('audit_log').select('id, at, actor_name, action, entity, entity_id, summary, changes').order('id', { ascending: false })
  if (entity) q = q.eq('entity', entity)
  return must(await q.range((page - 1) * AUDIT_PAGE, page * AUDIT_PAGE)) as AuditEntry[]
}
