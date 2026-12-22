import { beforeAll, describe, expect, it } from 'vitest'
import { as, asAnon, createDb, futureThursday, futureWednesday, IDS, labId, type Db } from './harness'

let db: Db
let lab1: string, lab2: string, lab3: string
const wed = futureWednesday(), thu = futureThursday()

type Req = { id: string; code: string; status: string }
const create = async (user: string, lab: string, date: string, slot: number, type = 'other') =>
  (await as(db, user, () => db.query<Req>('select * from public.create_reservation_request($1,$2,$3::smallint,$4::public.reservation_type,5,$5)', [lab, date, slot, type, 'Motivo']))).rows[0]
const rpc = (user: string, sql: string, params: unknown[] = []) => as(db, user, () => db.query<any>(sql, params))
const save = (user: string, id: string | null, lab: string, date: string, slot: number, requester: string | null = IDS.prof, type = 'exam') =>
  rpc(user, 'select * from public.staff_save_reservation($1,$2,$3,$4,$5::smallint,$6::public.reservation_type,5,$7)', [id, requester, lab, date, slot, type, 'Examen'])
const addDocument = async (user: string, requestId: string) => {
  const path = `${user}/${requestId}/${crypto.randomUUID()}.pdf`
  await rpc(user, `insert into storage.objects (bucket_id, name) values ('request-documents', $1)`, [path])
  return rpc(user, 'select public.attach_request_document($1,$2,$3,1000)', [requestId, path, 'permiso.pdf'])
}

beforeAll(async () => {
  db = await createDb()
  lab1 = await labId(db, 'LAB-01'); lab2 = await labId(db, 'LAB-02'); lab3 = await labId(db, 'LAB-03')
}, 120000)

describe('public access', () => {
  it('shows only visible labs and never internal notes', async () => {
    const rows = await asAnon(db, () => db.query<{ code: string }>('select code from public.labs'))
    expect(rows.rows.map((r) => r.code)).toContain('LAB-01')
    expect(rows.rows.map((r) => r.code)).not.toContain('LAB-10')
    await expect(asAnon(db, () => db.query('select notes from public.labs'))).rejects.toThrow(/permission denied/)
  })
  it('availability hides reservation codes and hidden labs from visitors', async () => {
    await save(IDS.admin, null, lab3, wed, 7)
    const anon = await asAnon(db, () => db.query<any>('select * from public.get_availability($1) where lab_id=$2 and slot_id=7', [wed, lab3]))
    expect(anon.rows[0]).toMatchObject({ status: 'reserved', reserved_code: null })
    const signedIn = await rpc(IDS.prof, 'select * from public.get_availability($1) where lab_id=$2 and slot_id=7', [wed, lab3])
    expect(signedIn.rows[0].reserved_code).toMatch(/^SOL-/)
    const hidden = await labId(db, 'LAB-10')
    expect((await asAnon(db, () => db.query('select * from public.get_availability($1) where lab_id=$2', [wed, hidden]))).rows).toHaveLength(0)
    expect((await rpc(IDS.manager, 'select * from public.get_availability($1) where lab_id=$2', [wed, hidden])).rows).toHaveLength(7)
  })
  it.each(['profiles', 'reservation_requests', 'notifications', 'request_documents', 'audit_log', 'subjects', 'class_schedules'])('visitors cannot read %s', async (table) => {
    await expect(asAnon(db, () => db.query(`select * from public.${table}`))).rejects.toThrow(/permission denied/)
  })
  it('visitors can only execute the two public read functions', async () => {
    const r = await db.query<{ name: string }>(`select proname as name from pg_proc where pronamespace='public'::regnamespace and has_function_privilege('anon', oid, 'execute') order by 1`)
    expect(r.rows.map((x) => x.name)).toEqual(['get_availability', 'get_lab_schedule'])
  })
})

describe('role matrix', () => {
  it('manager edits labs but cannot delete them; professor can do neither', async () => {
    expect((await rpc(IDS.manager, `update public.labs set floor='Piso 9' where id=$1 returning id`, [lab1])).rows).toHaveLength(1)
    expect((await rpc(IDS.manager, 'delete from public.labs where id=$1 returning id', [lab1])).rows).toHaveLength(0)
    expect((await rpc(IDS.prof, `update public.labs set floor='X' where id=$1 returning id`, [lab1])).rows).toHaveLength(0)
  })
  it('a lab with reservations cannot be deleted even by the administrator', async () => {
    await expect(rpc(IDS.admin, 'delete from public.labs where id=$1', [lab3])).rejects.toThrow(/foreign key/)
  })
  it('manager maintains subjects and timetable', async () => {
    const s = (await rpc(IDS.manager, `select id from public.subjects where code='ISWD453'`)).rows[0].id
    await rpc(IDS.manager, 'insert into public.class_schedules (lab_id, weekday, slot_id, subject_id, group_label) values ($1,5,1,$2,$3)', [lab1, s, 'GR1'])
    const visible = await asAnon(db, () => db.query<any>('select * from public.get_lab_schedule($1) where weekday=5', [lab1]))
    expect(visible.rows[0]).toMatchObject({ subject_code: 'ISWD453', career_code: 'SW', group_label: 'GR1' })
    await expect(rpc(IDS.prof, 'insert into public.class_schedules (lab_id, weekday, slot_id) values ($1,5,2)', [lab1])).rejects.toThrow(/row-level security/)
  })
  it('only the administrator manages users, rules and the audit trail', async () => {
    await expect(rpc(IDS.manager, `select public.admin_update_user($1,'Hack','admin',true)`, [IDS.manager])).rejects.toThrow(/FORBIDDEN/)
    await expect(rpc(IDS.manager, 'insert into public.cultural_blocks (weekday, slot_id) values (5,3)')).rejects.toThrow(/row-level security/)
    expect((await rpc(IDS.manager, 'select * from public.audit_log')).rows).toHaveLength(0)
    expect((await rpc(IDS.admin, 'select * from public.audit_log')).rows.length).toBeGreaterThan(0)
    await expect(rpc(IDS.manager, 'select * from public.admin_list_users()')).rejects.toThrow(/FORBIDDEN/)
    expect((await rpc(IDS.admin, 'select * from public.admin_list_users()')).rows.length).toBeGreaterThan(3)
    expect((await rpc(IDS.manager, 'select * from public.profiles')).rows).toHaveLength(1)
  })
  it('nobody can write the audit trail', async () => {
    await expect(rpc(IDS.admin, `insert into public.audit_log (action, entity) values ('x','y')`)).rejects.toThrow(/permission denied/)
    await expect(rpc(IDS.admin, 'delete from public.audit_log')).rejects.toThrow(/permission denied/)
  })
})

describe('users', () => {
  it('changes role, keeps auth metadata in sync and audits the actor', async () => {
    await rpc(IDS.admin, `select public.admin_update_user($1,'Prof Dos','lab_manager',true)`, [IDS.prof2])
    expect((await db.query<any>('select raw_app_meta_data from auth.users where id=$1', [IDS.prof2])).rows[0].raw_app_meta_data.role).toBe('lab_manager')
    const log = await db.query<any>(`select * from public.audit_log where entity='profiles' and entity_id=$1 order by id desc limit 1`, [IDS.prof2])
    expect(log.rows[0]).toMatchObject({ actor_id: IDS.admin, action: 'update' })
    await rpc(IDS.admin, `select public.admin_update_user($1,'Prof Dos','professor',true)`, [IDS.prof2])
  })
  it('a deactivated account loses every permission at once', async () => {
    await rpc(IDS.admin, `select public.admin_update_user($1,'Prof Dos','professor',false)`, [IDS.prof2])
    await expect(create(IDS.prof2, lab2, wed, 1)).rejects.toThrow(/FORBIDDEN/)
    await rpc(IDS.admin, `select public.admin_update_user($1,'Prof Dos','professor',true)`, [IDS.prof2])
  })
  it('administrators cannot demote, deactivate or delete themselves', async () => {
    await expect(rpc(IDS.admin, `select public.admin_update_user($1,'Admin','professor',true)`, [IDS.admin])).rejects.toThrow(/SELF_CHANGE/)
    await expect(rpc(IDS.admin, `select public.admin_update_user($1,'Admin','admin',false)`, [IDS.admin])).rejects.toThrow(/SELF_CHANGE/)
    await expect(rpc(IDS.admin, 'select public.admin_delete_user($1)', [IDS.admin])).rejects.toThrow(/SELF_CHANGE/)
  })
  it('deletes unused accounts and protects those with records', async () => {
    const id = '00000000-0000-0000-0000-0000000000e1'
    await db.query(`insert into auth.users (id,email) values ($1,'temp@epn.edu.ec')`, [id])
    await rpc(IDS.admin, 'select public.admin_delete_user($1)', [id])
    expect((await db.query('select 1 from public.profiles where id=$1', [id])).rows).toHaveLength(0)
    await create(IDS.prof, lab2, wed, 1)
    await expect(rpc(IDS.admin, 'select public.admin_delete_user($1)', [IDS.prof])).rejects.toThrow(/USER_HAS_RECORDS/)
  })
})

describe('cultural block and documents', () => {
  it('forbids classes and exams', async () => {
    await expect(create(IDS.prof, lab1, thu, 3, 'exam')).rejects.toThrow(/CULTURAL_BLOCK/)
    await expect(create(IDS.prof, lab1, thu, 3, 'class_recovery')).rejects.toThrow(/CULTURAL_BLOCK/)
  })
  it('an event needs a document before approval', async () => {
    const r = await create(IDS.prof, lab1, thu, 3, 'cultural_event')
    await expect(rpc(IDS.manager, 'select public.approve_reservation_request($1)', [r.id])).rejects.toThrow(/DOCUMENT_REQUIRED/)
    await rpc(IDS.manager, 'select public.request_justification($1,$2)', [r.id, 'Adjunta el permiso del subdecano'])
    expect((await rpc(IDS.prof, `select * from public.notifications where kind='justification' and request_id=$1`, [r.id])).rows).toHaveLength(1)
    await addDocument(IDS.prof, r.id)
    await rpc(IDS.manager, 'select public.approve_reservation_request($1)', [r.id])
    expect((await rpc(IDS.prof, `select * from public.notifications where kind='approved' and request_id=$1`, [r.id])).rows).toHaveLength(1)
  })
  it('documents are private to the owner and staff', async () => {
    expect((await rpc(IDS.prof, 'select * from storage.objects')).rows).toHaveLength(1)
    expect((await rpc(IDS.manager, 'select * from storage.objects')).rows).toHaveLength(1)
    expect((await rpc(IDS.prof2, 'select * from storage.objects')).rows).toHaveLength(0)
    expect((await rpc(IDS.prof2, 'select * from public.request_documents')).rows).toHaveLength(0)
  })
  it('nobody can upload into or register a document for a foreign request', async () => {
    const r = await create(IDS.prof, lab1, thu, 4)
    await expect(rpc(IDS.prof2, `insert into storage.objects (bucket_id, name) values ('request-documents', $1)`, [`${IDS.prof}/${r.id}/x.pdf`])).rejects.toThrow(/row-level security/)
    await expect(rpc(IDS.prof2, `insert into storage.objects (bucket_id, name) values ('request-documents', $1)`, [`${IDS.prof2}/${r.id}/${crypto.randomUUID()}.pdf`])).rejects.toThrow(/row-level security/)
    await expect(rpc(IDS.prof2, 'select public.attach_request_document($1,$2,$3,10)', [r.id, 'x', 'x.pdf'])).rejects.toThrow(/FORBIDDEN/)
    await expect(rpc(IDS.prof, 'select public.attach_request_document($1,$2,$3,10)', [r.id, `${IDS.prof}/${r.id}/missing.pdf`, 'x.pdf'])).rejects.toThrow(/DOCUMENT_INVALID/)
  })
})

describe('rules that hold for every client', () => {
  const upload = (id: string, name = `${crypto.randomUUID()}.pdf`) => rpc(IDS.prof, `insert into storage.objects (bucket_id, name) values ('request-documents', $1)`, [`${IDS.prof}/${id}/${name}`])
  it('only accepts well-formed document paths, six at most', async () => {
    const r = await create(IDS.prof, lab3, thu, 5)
    await expect(upload(r.id, 'page.html')).rejects.toThrow(/row-level security/)
    await expect(upload(r.id, `../${crypto.randomUUID()}.pdf`)).rejects.toThrow(/row-level security/)
    for (let i = 0; i < 6; i++) await upload(r.id)
    await expect(upload(r.id)).rejects.toThrow(/row-level security/)
    await rpc(IDS.prof, 'select public.cancel_reservation_request($1)', [r.id])
  })
  it('never books a block that already ended, not even for staff', async () => {
    await expect(save(IDS.manager, null, lab1, '2024-05-15', 1)).rejects.toThrow(/PAST_DATE/)
    await expect(db.query(`insert into public.reservation_requests (requester_id,lab_id,date,slot_id,reservation_type,attendees,reason) values ($1,$2,'2024-05-15',1,'other',5,'x')`, [IDS.prof, lab1])).rejects.toThrow(/PAST_DATE/)
  })
  it('never places a weekly class on the cultural block', async () => {
    const subject = (await db.query<{ id: string }>('select id from public.subjects limit 1')).rows[0].id
    await expect(rpc(IDS.manager, 'insert into public.class_schedules (lab_id,weekday,slot_id,subject_id) values ($1,4,3,$2)', [lab1, subject])).rejects.toThrow(/CULTURAL_BLOCK/)
  })
})

describe('review fixes', () => {
  const past = async (status: string, slot: number, date = '2024-05-15') => {
    await db.exec('alter table public.reservation_requests disable trigger reservation_requests_not_past')
    const r = await db.query<Req>(`insert into public.reservation_requests (code,requester_id,lab_id,date,slot_id,reservation_type,attendees,reason,status) values ($1,$2,$3,$4,$5,'other',5,'x',$6::public.request_status) returning id`,
      [`SOL-P-${crypto.randomUUID().slice(0, 8)}`, IDS.prof2, lab2, date, slot, status])
    await db.exec('alter table public.reservation_requests enable trigger reservation_requests_not_past')
    return r.rows[0].id
  }
  it('a reservation that took place cannot be cancelled or moved', async () => {
    const id = await past('approved', 1)
    await expect(rpc(IDS.prof2, 'select public.cancel_reservation_request($1)', [id])).rejects.toThrow(/ALREADY_HELD/)
    await expect(rpc(IDS.manager, 'select public.staff_cancel_reservation($1,$2)', [id, 'x'])).rejects.toThrow(/ALREADY_HELD/)
    await expect(save(IDS.manager, id, lab2, wed, 1)).rejects.toThrow(/ALREADY_HELD/)
  })
  it('an expired request cannot be approved, but can be rejected or moved', async () => {
    const id = await past('pending', 2)
    await expect(db.query(`update public.reservation_requests set status='approved' where id=$1`, [id])).rejects.toThrow(/PAST_DATE/)
    await rpc(IDS.manager, 'select public.reject_reservation_request($1,$2)', [id, 'Venció'])
    const other = await past('pending', 3)
    await save(IDS.manager, other, lab2, wed, 1)
    await rpc(IDS.manager, 'select public.staff_cancel_reservation($1,$2)', [other, 'x'])
  })
  it('expired requests do not use up the pending limit', async () => {
    const ids: string[] = []
    for (let i = 0; i < 20; i++) ids.push(await past('pending', (i % 7) + 1, `2024-05-${10 + i}`))
    const r = await create(IDS.prof2, lab2, wed, 7)
    expect(r.status).toBe('pending')
    await rpc(IDS.prof2, 'select public.cancel_reservation_request($1)', [r.id])
    await db.query('delete from public.reservation_requests where id = any($1)', [ids])
  })
  it('teachers still see the hidden laboratory of their own reservation, and only that one', async () => {
    const hidden = await labId(db, 'LAB-10')
    await save(IDS.manager, null, hidden, wed, 6, IDS.prof)
    const names = async (u: string) => (await rpc(u, 'select code from public.list_my_labs()')).rows.map((x) => x.code)
    expect(await names(IDS.prof)).toContain('LAB-10')
    expect(await names(IDS.student)).toEqual([])
    expect((await rpc(IDS.prof, 'select 1 from public.labs where id=$1', [hidden])).rows).toHaveLength(0)
  })
})

describe('internal data', () => {
  it('only staff read internal notes', async () => {
    await expect(rpc(IDS.prof, 'select notes from public.labs')).rejects.toThrow(/permission denied/)
    await expect(rpc(IDS.prof, 'select * from public.list_lab_notes()')).rejects.toThrow(/FORBIDDEN/)
    expect((await rpc(IDS.manager, 'select * from public.list_lab_notes()')).rows.length).toBeGreaterThan(0)
    await rpc(IDS.manager, 'update public.labs set notes=$2 where id=$1', [lab1, 'interno'])
  })
  it('the timetable and closures of a hidden laboratory are hidden too', async () => {
    const hidden = await labId(db, 'LAB-10')
    await rpc(IDS.manager, `insert into public.lab_unavailability (lab_id,date,slot_id,reason) values ($1,$2,1,'Reparación')`, [hidden, wed])
    const sql = 'select 1 from public.lab_unavailability where lab_id=$1'
    expect((await rpc(IDS.prof, sql, [hidden])).rows).toHaveLength(0)
    expect((await rpc(IDS.manager, sql, [hidden])).rows).toHaveLength(1)
  })
})

describe('staff reservations', () => {
  it('assigns a hidden lab on behalf of a professor, who cannot request it directly', async () => {
    const hidden = await labId(db, 'LAB-10')
    await expect(create(IDS.prof, hidden, wed, 2)).rejects.toThrow(/LAB_NOT_FOUND/)
    const r = await save(IDS.manager, null, hidden, wed, 2)
    expect(r.rows[0]).toMatchObject({ status: 'approved', requester_id: IDS.prof })
  })
  it('moves a reservation and rejects an occupied destination', async () => {
    const a = (await save(IDS.manager, null, lab2, wed, 5)).rows[0]
    await save(IDS.manager, null, lab2, wed, 6)
    await expect(save(IDS.manager, a.id, lab2, wed, 6)).rejects.toThrow(/SLOT_UNAVAILABLE/)
    expect((await save(IDS.manager, a.id, lab2, wed, 7)).rows[0].slot_id).toBe(7)
    expect((await save(IDS.manager, a.id, lab2, wed, 7)).rows[0].slot_id).toBe(7)
  })
  it('cancels with a reason; only the administrator deletes', async () => {
    const a = (await save(IDS.manager, null, lab1, wed, 6)).rows[0]
    await expect(rpc(IDS.manager, 'select public.staff_cancel_reservation($1,$2)', [a.id, ' '])).rejects.toThrow(/REASON_REQUIRED/)
    await rpc(IDS.manager, 'select public.staff_cancel_reservation($1,$2)', [a.id, 'Mantenimiento'])
    await expect(rpc(IDS.manager, 'select public.admin_delete_reservation($1)', [a.id])).rejects.toThrow(/FORBIDDEN/)
    await rpc(IDS.admin, 'select public.admin_delete_reservation($1)', [a.id])
    expect((await db.query('select 1 from public.reservation_requests where id=$1', [a.id])).rows).toHaveLength(0)
  })
  it('professors cannot use staff operations', async () => {
    await expect(save(IDS.prof, null, lab1, wed, 6)).rejects.toThrow(/FORBIDDEN/)
    await expect(rpc(IDS.prof, 'select public.search_reservations()')).rejects.toThrow(/FORBIDDEN/)
    await expect(rpc(IDS.prof, 'select * from public.list_professors()')).rejects.toThrow(/FORBIDDEN/)
  })
  it('search paginates, counts and flags conflicts like the full list', async () => {
    await create(IDS.prof, lab2, wed, 3); await create(IDS.prof2, lab2, wed, 3)
    const search = async (args: string) => (await rpc(IDS.manager, `select public.search_reservations(${args}) as r`)).rows[0].r
    const full = (await rpc(IDS.manager, 'select * from public.list_reservations_admin()')).rows
    const all = await search('p_size => 100')
    expect(all.total).toBe(full.length)
    for (const row of all.rows) expect(row).toMatchObject({ has_conflict: full.find((f) => f.id === row.id).has_conflict, is_blocked: full.find((f) => f.id === row.id).is_blocked })
    const p1 = await search('p_size => 2'), p2 = await search('p_size => 2, p_page => 2')
    expect([...p1.rows, ...p2.rows].map((r: Req) => r.id)).toEqual(all.rows.slice(0, 4).map((r: Req) => r.id))
    expect((await search('p_conflicts => true')).total).toBe(2)
  })
})

describe('reminders', () => {
  it('creates one reminder per approved reservation in the next 24 hours', async () => {
    await db.exec(`insert into public.reservation_requests (code, requester_id, lab_id, date, slot_id, reservation_type, attendees, reason, status)
      select 'REM-1', '${IDS.prof}', '${lab3}', (s.at at time zone 'America/Guayaquil')::date, s.slot, 'other', 1, 'x', 'approved'
      from (select t.id as slot, (public.today_local() + d + t.start_time) at time zone 'America/Guayaquil' as at from public.time_slots t, generate_series(0,1) d) s
      where s.at > now() + interval '5 minutes' order by s.at limit 1`)
    expect((await rpc(IDS.prof, 'select public.ensure_reminders() as n')).rows[0].n).toBe(1)
    expect((await rpc(IDS.prof, 'select public.ensure_reminders() as n')).rows[0].n).toBe(0)
  })
})
