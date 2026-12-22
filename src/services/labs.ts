import type { SupabaseClient } from '@supabase/supabase-js'
import { must } from '@/lib/domain/errors'
import { isLabCode } from '@/lib/domain/qr'
import type { Lab, ManagedLab, ScheduleEntry, TimeSlot } from '@/types'

const LAB_COLUMNS = 'id, code, name, building, floor, room, capacity, computers_count, has_projector, software, extra_equipment, is_visible'
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

/** RLS returns hidden laboratories to staff only. */
export async function listLabs(db: SupabaseClient): Promise<Lab[]> {
  return must(await db.from('labs').select(LAB_COLUMNS).order('code')) as Lab[]
}
export async function listManagedLabs(db: SupabaseClient): Promise<ManagedLab[]> {
  const [labs, rows] = await Promise.all([listLabs(db), db.rpc('list_lab_notes')]) // notes are not readable from the table
  const notes = new Map((must(rows) as { lab_id: string; notes: string }[]).map((r) => [r.lab_id, r.notes]))
  return labs.map((l) => ({ ...l, notes: notes.get(l.id) ?? null }))
}
/** Accepts the id or the printed code (LAB-01). */
export async function getLab(db: SupabaseClient, ref: string): Promise<Lab | null> {
  const column = isLabCode(ref) ? 'code' : UUID.test(ref) ? 'id' : null
  if (!column) return null
  const { data, error } = await db.from('labs').select(LAB_COLUMNS).eq(column, ref).maybeSingle()
  if (error) throw new Error(error.message)
  return data as Lab | null
}
export async function listTimeSlots(db: SupabaseClient): Promise<TimeSlot[]> {
  return must(await db.from('time_slots').select('id, start_time, end_time').order('id')) as TimeSlot[]
}
/** Weekly timetable without teacher data. */
export async function getLabSchedule(db: SupabaseClient, labId: string): Promise<ScheduleEntry[]> {
  return must(await db.rpc('get_lab_schedule', { p_lab_id: labId })) as ScheduleEntry[]
}
