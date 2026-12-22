/** Read-only verification of the real SIGELAB project (no writes). Run: npm run verify:supabase */
import { createClient } from '@supabase/supabase-js'
import { sigelabEnv, SIGELAB_REF } from '../tests/live/guard.ts'
const { url, service, anon } = sigelabEnv()
console.log('Project ref verified:', SIGELAB_REF)
const h = (k: string) => ({ apikey: k, Prefer: 'count=exact' })
const TABLES = ['profiles', 'labs', 'time_slots', 'class_schedules', 'lab_unavailability', 'reservation_requests', 'request_status_history', 'notifications',
  'careers', 'subjects', 'cultural_blocks', 'request_documents', 'audit_log']
let bad = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'OK   ' : 'FALLA'} ${m}`); if (!c) bad++ }
// Data access uses the demo admin's session (RLS applies); the secret key is never used for PostgREST.
const admin = createClient(url, anon, { auth: { persistSession: false } })
const login = await admin.auth.signInWithPassword({ email: 'jorge.vasconez@epn.edu.ec', password: process.env.DEMO_PASSWORD ?? '' })
ok(!login.error, 'login administrador demo')
const counts: Record<string, number | null> = {}
for (const t of TABLES) {
  const r = await admin.from(t).select(t === 'labs' ? 'id' : '*', { count: 'exact', head: true }) // internal notes are not readable from the table
  counts[t] = r.count
  ok(!r.error, `tabla ${t} accesible (${r.count} filas)`)
}
const spec = await (await fetch(`${url}/rest/v1/`, { headers: { apikey: service } })).json()
const rpcs = Object.keys(spec.paths ?? {}).filter((p) => p.startsWith('/rpc/')).map((p) => p.slice(5))
for (const f of ['create_reservation_request', 'approve_reservation_request', 'reject_reservation_request', 'cancel_reservation_request', 'list_reservations_admin', 'get_availability', 'slot_status',
  'get_lab_schedule', 'search_reservations', 'staff_save_reservation', 'staff_cancel_reservation', 'request_justification', 'attach_request_document', 'ensure_reminders', 'admin_list_users', 'admin_update_user', 'admin_delete_user', 'usage_report', 'list_lab_notes', 'list_my_labs'])
  ok(rpcs.includes(f), `función RPC ${f}`)
ok((counts.labs ?? 0) >= 8, 'labs >= 8 filas')
ok((counts.careers ?? 0) >= 4 && (counts.subjects ?? 0) > 100, `catálogo: ${counts.careers} carreras y ${counts.subjects} materias`)
ok(counts.time_slots === 7, 'time_slots = 7 filas')
// Visitors (publishable key, no session) read the public catalogue and nothing else
for (const t of TABLES.filter((x) => x !== 'time_slots')) {
  const r = await fetch(`${url}/rest/v1/${t}?select=*&limit=1`, { headers: { apikey: anon } })
  const rows = r.ok ? await r.json() : null
  ok(!r.ok || (Array.isArray(rows) && rows.length === 0), `anon sin acceso a ${t} (${r.status})`)
}
const visitor = createClient(url, anon, { auth: { persistSession: false } })
const visible = await visitor.from('labs').select('code, is_visible')
ok(!visible.error && visible.data.length > 0 && visible.data.every((l) => l.is_visible), `anon solo ve laboratorios visibles (${visible.data?.length})`)
const cells = await visitor.rpc('get_availability', { p_date: '2030-01-01' })
ok(!cells.error && (cells.data as { reserved_code: string | null }[]).every((c) => c.reserved_code === null), 'anon ve disponibilidad sin códigos de reserva')
for (const [fn, args] of Object.entries({ search_reservations: {}, admin_list_users: {}, list_reservations_admin: {}, list_lab_notes: {} }))
  ok(!!(await visitor.rpc(fn, args)).error, `anon no puede ejecutar ${fn}`)
process.exit(bad ? 1 : 0)
