'use server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { runAction } from '@/lib/action'
import { STAFF } from '@/lib/auth'
import { readSchedule, readSubjects } from '@/lib/domain/csv'
import { DbError, must } from '@/lib/domain/errors'
import { addDays, isoWeekday, todayLocal } from '@/lib/domain/labels'
import { siteOrigin } from '@/lib/site'
import {
  blockCellSchema, blockSchema, careerSchema, classCellSchema, classSchema, culturalCellSchema, culturalSchema, idSchema,
  importSchema, inviteSchema, labSchema, recoverySchema, subjectSchema, unblockSchema, userSchema, visibilitySchema,
} from '@/lib/validation/management'
import { listManagedLabs, listTimeSlots } from '@/services/labs'
import { listCareers, listSubjects } from '@/services/management'
import type { ActionResult } from '@/types'

type Done = ActionResult<undefined>
type Warned = ActionResult<{ warning?: string; count?: number }>

/** RLS hides rows instead of failing, so "nothing changed" has to be reported. */
function touched(result: { data: unknown[] | null; error: { message: string; code?: string } | null }) {
  if (!must(result).length) throw new DbError('NOT_FOUND')
}

// --------------------------------------------------------- laboratories
export async function saveLabAction(raw: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(STAFF, labSchema, raw, async (db, { id, ...lab }) => {
    const rows = must(id ? await db.from('labs').update(lab).eq('id', id).select('id') : await db.from('labs').insert(lab).select('id')) as { id: string }[]
    if (!rows.length) throw new DbError('NOT_FOUND')
    return { id: rows[0].id }
  })
}
export async function setLabVisibilityAction(raw: unknown): Promise<Done> {
  return runAction(STAFF, visibilitySchema, raw, async (db, { id, visible }) => { touched(await db.from('labs').update({ is_visible: visible }).eq('id', id).select('id')); return undefined })
}
export async function deleteLabAction(raw: unknown): Promise<Done> {
  return runAction(['admin'], idSchema, raw, async (db, { id }) => { touched(await db.from('labs').delete().eq('id', id).select('id')); return undefined })
}

// ---------------------------------------------------- careers & subjects
export async function saveCareerAction(raw: unknown): Promise<Done> {
  return runAction(STAFF, careerSchema, raw, async (db, { id, ...career }) => {
    touched(id ? await db.from('careers').update(career).eq('id', id).select('id') : await db.from('careers').insert(career).select('id')); return undefined
  })
}
export async function deleteCareerAction(raw: unknown): Promise<Done> {
  return runAction(STAFF, idSchema, raw, async (db, { id }) => { touched(await db.from('careers').delete().eq('id', id).select('id')); return undefined })
}
export async function saveSubjectAction(raw: unknown): Promise<Done> {
  return runAction(STAFF, subjectSchema, raw, async (db, { id, ...subject }) => {
    touched(id ? await db.from('subjects').update(subject).eq('id', id).select('id') : await db.from('subjects').insert(subject).select('id')); return undefined
  })
}
export async function deleteSubjectAction(raw: unknown): Promise<Done> {
  return runAction(STAFF, idSchema, raw, async (db, { id }) => { touched(await db.from('subjects').delete().eq('id', id).select('id')); return undefined })
}

/** Imports are all or nothing: a file with one bad row changes nothing. */
const importErrors = (errors: string[]): ActionResult<never> => ({
  ok: false, error: errors.slice(0, 8).join('\n') + (errors.length > 8 ? `\n…y ${errors.length - 8} filas más con problemas.` : ''),
})
class ImportError extends Error { constructor(readonly errors: string[]) { super('import') } }
async function runImport(raw: unknown, work: (db: SupabaseClient, text: string) => Promise<{ warning?: string; count: number }>): Promise<Warned> {
  let problems: string[] | null = null
  const result = await runAction(STAFF, importSchema, raw, async (db, { text }) => {
    try { return await work(db, text) } catch (e) {
      if (!(e instanceof ImportError)) throw e
      problems = e.errors
      return { count: 0 }
    }
  })
  return problems ? importErrors(problems) : result
}
/** The same key twice in one statement makes PostgreSQL fail; the last row wins. */
const unique = <T>(rows: T[], key: (row: T) => string) => [...new Map(rows.map((r) => [key(r), r])).values()]

export async function importSubjectsAction(raw: unknown): Promise<Warned> {
  return runImport(raw, async (db, text) => {
    const { rows, errors } = readSubjects(text)
    if (errors.length) throw new ImportError(errors)
    const careers = new Map((await listCareers(db)).map((c) => [c.code, c.id]))
    const unknown = [...new Set(rows.map((r) => r.career).filter((c) => !careers.has(c)))]
    if (unknown.length) throw new ImportError([`Crea primero estas carreras: ${unknown.join(', ')}.`])
    const values = unique(rows.map((r) => ({ career_id: careers.get(r.career)!, code: r.code, name: r.name, ...(r.semester === undefined ? {} : { semester: r.semester }) })), (r) => `${r.career_id}${r.code}`)
    must(await db.from('subjects').upsert(values, { onConflict: 'career_id,code' }).select('id'))
    return { count: values.length }
  })
}

// ------------------------------------------------------ weekly timetable
/** Classes win over reservations, so staff must hear about the approved ones they step on. */
async function weeklyCollisions(db: SupabaseClient, cells: { lab_id: string; weekday: number; slot_id: number }[]): Promise<string | undefined> {
  const keys = new Set(cells.map((c) => `${c.lab_id}${c.weekday}${c.slot_id}`))
  const rows = must(await db.from('reservation_requests').select('code, lab_id, date, slot_id').eq('status', 'approved').gte('date', todayLocal())
    .in('lab_id', [...new Set(cells.map((c) => c.lab_id))])) as { code: string; lab_id: string; date: string; slot_id: number }[]
  return collisionMessage(rows.filter((r) => keys.has(`${r.lab_id}${isoWeekday(r.date)}${r.slot_id}`)))
}
const collisionMessage = (rows: { code: string }[]) => rows.length
  ? `Coincide con ${rows.length === 1 ? 'una reserva aprobada' : `${rows.length} reservas aprobadas`}: ${rows.slice(0, 5).map((r) => r.code).join(', ')}. Muévelas o avisa al docente.` : undefined

export async function saveClassAction(raw: unknown): Promise<Warned> {
  return runAction(STAFF, classSchema, raw, async (db, { slots, original, ...entry }) => {
    const rows = [...new Set(slots)].map((slot_id) => ({ ...entry, slot_id, subject: null }))
    touched(await db.from('class_schedules').upsert(rows, { onConflict: 'lab_id,weekday,slot_id' }).select('slot_id'))
    // Moving a class to another hour frees the one it had.
    if (original && !slots.includes(original)) must(await db.from('class_schedules').delete().match({ lab_id: entry.lab_id, weekday: entry.weekday, slot_id: original }).select('slot_id'))
    return { warning: await weeklyCollisions(db, rows) }
  })
}
export async function deleteClassAction(raw: unknown): Promise<Done> {
  return runAction(STAFF, classCellSchema, raw, async (db, cell) => { touched(await db.from('class_schedules').delete().match(cell).select('slot_id')); return undefined })
}
export async function clearScheduleAction(raw: unknown): Promise<Done> {
  return runAction(STAFF, idSchema, raw, async (db, { id }) => { touched(await db.from('class_schedules').delete().eq('lab_id', id).select('slot_id')); return undefined })
}
export async function importScheduleAction(raw: unknown): Promise<Warned> {
  return runImport(raw, async (db, text) => {
    const { rows, errors } = readSchedule(text)
    if (errors.length) throw new ImportError(errors)
    const [labs, careers, subjects, slots] = await Promise.all([listManagedLabs(db), listCareers(db), listSubjects(db), listTimeSlots(db)])
    const careerCode = new Map(careers.map((c) => [c.id, c.code]))
    const labId = new Map(labs.flatMap((l) => [[l.code, l.id], [l.name.toUpperCase(), l.id]] as const))
    const subjectId = new Map(subjects.map((s) => [`${careerCode.get(s.career_id)} ${s.code}`, s.id]))
    const slotId = new Map(slots.map((s) => [Number(s.start_time.slice(0, 2)), s.id]))
    const problems: string[] = []
    const cells = rows.map((r, i) => {
      const at = `Fila ${i + 2}: ` // row 1 is the header
      const lab_id = labId.get(r.lab), subject_id = subjectId.get(`${r.career} ${r.subject}`), slot_id = slotId.get(r.startHour)
      if (!lab_id) problems.push(`${at}no existe el laboratorio «${r.lab}».`)
      if (!subject_id) problems.push(`${at}no existe la materia ${r.subject} en la carrera ${r.career}.`)
      if (!slot_id) problems.push(`${at}ningún bloque empieza a las ${r.startHour}:00.`)
      return { lab_id: lab_id!, weekday: r.weekday, slot_id: slot_id!, subject_id: subject_id!, group_label: r.group, subject: null }
    })
    if (problems.length) throw new ImportError(problems)
    const values = unique(cells, (c) => `${c.lab_id}${c.weekday}${c.slot_id}`)
    must(await db.from('class_schedules').upsert(values, { onConflict: 'lab_id,weekday,slot_id' }).select('slot_id'))
    return { count: values.length, warning: await weeklyCollisions(db, values) }
  })
}

// ---------------------------------------------------------------- blocks
export async function saveBlocksAction(raw: unknown): Promise<Warned> {
  return runAction(STAFF, blockSchema, raw, async (db, b) => {
    const dates: string[] = []
    for (let d = b.from; d <= b.to; d = addDays(d, 1)) if (!b.skipWeekends || isoWeekday(d) <= 5) dates.push(d)
    const labs = [...new Set(b.labs)], slots = [...new Set(b.slots)]
    const rows = dates.flatMap((date) => labs.flatMap((lab_id) => slots.map((slot_id) => ({ lab_id, date, slot_id, reason: b.reason }))))
    if (!rows.length || rows.length > 5000) throw new DbError('INVALID_RANGE')
    must(await db.from('lab_unavailability').upsert(rows, { onConflict: 'lab_id,date,slot_id' }).select('slot_id').limit(1))
    const taken = must(await db.from('reservation_requests').select('code').eq('status', 'approved').in('lab_id', labs).in('slot_id', slots).in('date', dates)) as { code: string }[]
    return { count: rows.length, warning: collisionMessage(taken) }
  })
}
export async function deleteBlockAction(raw: unknown): Promise<Done> {
  return runAction(STAFF, blockCellSchema, raw, async (db, cell) => { touched(await db.from('lab_unavailability').delete().match(cell).select('slot_id')); return undefined })
}
export async function clearBlocksAction(raw: unknown): Promise<Done> {
  return runAction(STAFF, unblockSchema, raw, async (db, { labs, from, to }) => {
    touched(await db.from('lab_unavailability').delete().in('lab_id', labs).gte('date', from).lte('date', to).select('slot_id')); return undefined
  })
}
export async function saveCulturalAction(raw: unknown): Promise<Done> {
  return runAction(['admin'], culturalSchema, raw, async (db, block) => { touched(await db.from('cultural_blocks').insert(block).select('slot_id')); return undefined })
}
export async function deleteCulturalAction(raw: unknown): Promise<Done> {
  return runAction(['admin'], culturalCellSchema, raw, async (db, cell) => { touched(await db.from('cultural_blocks').delete().match(cell).select('slot_id')); return undefined })
}

// ----------------------------------------------------------------- users
/** The Edge Function holds the secret key and checks that the caller is an active administrator. */
async function accessLink(db: SupabaseClient, body: Record<string, string>): Promise<{ link: string; email: string }> {
  const { data, error } = await db.functions.invoke('invite-user', { body })
  if (error) {
    const response = (error as { context?: unknown }).context
    const code = response instanceof Response ? ((await response.json().catch(() => null)) as { error?: string } | null)?.error : undefined
    throw new DbError(code ?? 'INVITE_FAILED')
  }
  const { tokenHash, type } = data as { tokenHash: string; type: string }
  // The token goes in the fragment: browsers never send it to servers, logs or referrers.
  return { link: `${await siteOrigin()}/activar#token=${encodeURIComponent(tokenHash)}&type=${type}`, email: body.email }
}
export async function inviteUserAction(raw: unknown) {
  return runAction(['admin'], inviteSchema, raw, (db, input) => accessLink(db, { action: 'invite', ...input }))
}
export async function recoveryLinkAction(raw: unknown) {
  return runAction(['admin'], recoverySchema, raw, (db, { email }) => accessLink(db, { action: 'recovery', email }))
}
export async function saveUserAction(raw: unknown): Promise<Done> {
  return runAction(['admin'], userSchema, raw, async (db, u) => {
    must(await db.rpc('admin_update_user', { p_user: u.id, p_full_name: u.full_name, p_role: u.role, p_active: u.is_active })); return undefined
  })
}
export async function deleteUserAction(raw: unknown): Promise<Done> {
  return runAction(['admin'], idSchema, raw, async (db, { id }) => { must(await db.rpc('admin_delete_user', { p_user: id })); return undefined })
}
