import { describe, expect, it } from 'vitest'
import { parseCsv, readSchedule, readSubjects, toCsv } from '@/lib/domain/csv'
import { toIcs } from '@/lib/domain/ics'
import { mobileItems, navigationFor } from '@/lib/domain/navigation'
import { contentSecurityPolicy } from '@/lib/security/headers'
import { allowInMemory } from '@/lib/security/rate-limit'
import { isPublicPath } from '@/lib/supabase/proxy'
import { blockSchema, labSchema, userSchema } from '@/lib/validation/management'

const id = '3f2504e0-4f89-41d3-9a0c-0305e82c3301'
describe('forms', () => {
  const lab = { code: 'lab-16', name: 'Lab. X', building: 'FIS', floor: '1', room: 'A', capacity: '12', computers_count: '', has_projector: '', software: 'Git, Docker', extra_equipment: '', notes: '' }
  it('reads an unchecked box as false when editing', () => {
    expect(labSchema.parse({ id, ...lab })).toMatchObject({ is_visible: false, code: 'LAB-16', capacity: 12, computers_count: null, software: ['Git', 'Docker'], notes: null })
    expect(labSchema.parse({ ...lab, is_visible: 'on' }).is_visible).toBe(true)
    expect(userSchema.parse({ id, full_name: 'Ana Paz', role: 'professor' }).is_active).toBe(false)
  })
  it('accepts one or many checked options and refuses none', () => {
    const block = { slots: '1', from: '2026-12-28', to: '2026-12-29', reason: 'Mantenimiento' }
    expect(blockSchema.parse({ ...block, labs: id })).toMatchObject({ labs: [id], slots: [1], skipWeekends: false })
    expect(blockSchema.safeParse(block).success).toBe(false)
    expect(blockSchema.safeParse({ ...block, labs: id, to: '2026-12-01' }).success).toBe(false)
  })
})
describe('csv', () => {
  it('reads quotes, semicolons and the byte order mark', () => {
    expect(parseCsv('\uFEFFa;b\r\n"x;1";"di ""hola"""\n')).toEqual([['a', 'b'], ['x;1', 'di "hola"']])
  })
  it('neutralises formulas and round-trips', () => {
    expect(toCsv([['=SUM(A1)', 'a,b', 3, null]])).toBe('\uFEFF\'=SUM(A1),"a,b",3,\r\n')
  })
  it('names the row with the problem', () => {
    expect(readSubjects('carrera,codigo,materia,semestre\nsw,iswd613,Aplicaciones Web,6\nSW,ISWD614,Otra,99').errors).toEqual(['Fila 3: el semestre debe ir de 1 a 10'])
    expect(readSchedule('laboratorio,dia,hora,carrera,codigo\nLAB-01,Miércoles,7:00-9:00,SW,ISWD613').rows[0]).toMatchObject({ weekday: 3, startHour: 7, group: null })
    expect(readSchedule('laboratorio,dia\nx,y').errors[0]).toContain('Faltan columnas: hora, carrera, codigo')
  })
})
it('calendar events use UTC, escape text and keep lines short', () => {
  const ics = toIcs({ uid: 'a', date: '2026-12-30', start: '07:00:00', end: '09:00:00', title: 'Examen, final; ñ'.repeat(8), location: 'FIS', description: 'l1\nl2' })
  expect(ics).toContain('DTSTART:20261230T120000Z')
  expect(ics).toContain('Examen\\, final\\; ñ')
  expect(ics).toContain('DESCRIPTION:l1\\nl2')
  for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
})
describe('access', () => {
  it('offers system sections only to administrators', () => {
    const hrefs = (role: Parameters<typeof navigationFor>[0]) => navigationFor(role).flatMap((g) => g.items.map((i) => i.href))
    expect(hrefs('admin')).toContain('/admin/users'); expect(hrefs('lab_manager')).not.toContain('/admin/users')
    expect(hrefs(null).some((h) => h.startsWith('/admin') || h.startsWith('/my-'))).toBe(false)
    expect(mobileItems(navigationFor('admin'))).toMatchObject({ more: true }); expect(mobileItems(navigationFor(null)).more).toBe(false)
  })
  it.each([['/', true], ['/laboratories/LAB-01', true], ['/activar', true], ['/laboratoriesx', false], ['/admin', false], ['/documentos/1', false], ['/my-requests', false]])('public path %s: %s', (path, open) => expect(isPublicPath(path)).toBe(open))
  it('policy allows only our scripts', () => {
    const csp = contentSecurityPolicy('abc', false)
    expect(csp).toContain("'nonce-abc'"); expect(csp).not.toContain('unsafe-eval'); expect(csp).toContain("frame-ancestors 'none'")
  })
  it('blocks the ninth attempt within a minute, per account', () => {
    const at = 1_000
    expect(Array.from({ length: 9 }, () => allowInMemory('login:a', at)).filter(Boolean)).toHaveLength(8)
    expect(allowInMemory('login:b', at)).toBe(true); expect(allowInMemory('login:a', at + 60_001)).toBe(true)
  })
})

it('a subject file without the semester column does not touch semesters', () => {
  expect(readSubjects('carrera,codigo,materia\nSW,ISWD613,Aplicaciones Web').rows[0].semester).toBeUndefined()
  expect(readSubjects('carrera,codigo,materia,semestre\nSW,ISWD613,Aplicaciones Web,').rows[0].semester).toBeNull()
})
