/** Small RFC 4180 reader. Detects comma, semicolon (Excel in Spanish) or tab from the header row. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const header = src.slice(0, src.indexOf('\n') === -1 ? undefined : src.indexOf('\n'))
  const sep = [';', '\t', ','].find((c) => header.includes(c)) ?? ','
  const rows: string[][] = []
  let row: string[] = [], cell = '', quoted = false
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { cell += '"'; i++ }
      else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"' && cell === '') quoted = true
    else if (c === sep) { row.push(cell.trim()); cell = '' }
    else if (c === '\n') { row.push(cell.trim()); rows.push(row); row = []; cell = '' }
    else cell += c
  }
  row.push(cell.trim()); rows.push(row)
  return rows.filter((r) => r.some(Boolean))
}

/** Leading = + - @ would run as a formula when the file is opened in a spreadsheet. */
export function toCsv(rows: (string | number | null)[][]): string {
  const cell = (v: string | number | null) => {
    const s = String(v ?? '')
    const safe = typeof v === 'string' && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s
    return /[",;\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
  }
  return '\uFEFF' + rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n'
}

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()

export interface ImportResult<T> { rows: T[]; errors: string[] }
function readTable<T>(text: string, columns: string[], required: string[], map: (get: (column: string) => string, has: (column: string) => boolean) => T | string): ImportResult<T> {
  const table = parseCsv(text)
  const header = (table[0] ?? []).map(plain)
  const missing = required.filter((c) => !header.includes(c))
  if (missing.length) return { rows: [], errors: [`Faltan columnas: ${missing.join(', ')}. Se esperaba: ${columns.join(', ')}.`] }
  if (table.length < 2) return { rows: [], errors: ['El archivo no tiene filas de datos.'] }
  if (table.length > 1001) return { rows: [], errors: ['Importa como máximo 1000 filas por archivo.'] }
  const out: ImportResult<T> = { rows: [], errors: [] }
  table.slice(1).forEach((r, i) => {
    const res = map((c) => r[header.indexOf(c)] ?? '', (c) => header.includes(c))
    if (typeof res === 'string') out.errors.push(`Fila ${i + 2}: ${res}`)
    else out.rows.push(res)
  })
  return out
}

export interface SubjectRow { career: string; code: string; name: string; /** undefined: the file has no such column */ semester?: number | null }
export function readSubjects(text: string): ImportResult<SubjectRow> {
  return readTable(text, ['carrera', 'codigo', 'materia', 'semestre'], ['carrera', 'codigo', 'materia'], (get, has) => {
    const semester = get('semestre')
    const row = { career: get('carrera').toUpperCase(), code: get('codigo').toUpperCase(), name: get('materia'), semester: has('semestre') ? (semester ? Number(semester) : null) : undefined }
    if (!/^[A-Z0-9-]{2,12}$/.test(row.career)) return 'el código de carrera no es válido'
    if (!/^[A-Z0-9-]{3,12}$/.test(row.code)) return 'el código de materia no es válido'
    if (row.name.length < 2 || row.name.length > 160) return 'el nombre de la materia debe tener entre 2 y 160 caracteres'
    if (row.semester != null && !(Number.isInteger(row.semester) && row.semester >= 1 && row.semester <= 10)) return 'el semestre debe ir de 1 a 10'
    return row
  })
}

export interface ScheduleRow { lab: string; weekday: number; startHour: number; career: string; subject: string; group: string | null }
const DAYS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo']
export function readSchedule(text: string): ImportResult<ScheduleRow> {
  return readTable(text, ['laboratorio', 'dia', 'hora', 'carrera', 'codigo', 'grupo'], ['laboratorio', 'dia', 'hora', 'carrera', 'codigo'], (get) => {
    const day = plain(get('dia')), weekday = /^[1-7]$/.test(day) ? Number(day) : DAYS.indexOf(day) + 1
    const hour = /^(\d{1,2})(?::00)?(?:\s*[-–].*)?$/.exec(get('hora'))?.[1]
    const row = { lab: get('laboratorio').toUpperCase(), weekday, startHour: Number(hour), career: get('carrera').toUpperCase(), subject: get('codigo').toUpperCase(), group: get('grupo') || null }
    if (!row.lab) return 'falta el laboratorio'
    if (!weekday) return `el día «${get('dia')}» no es válido`
    if (!hour) return `la hora «${get('hora')}» no es válida (ejemplo: 07:00)`
    if (!row.career || !row.subject) return 'falta la carrera o el código de materia'
    if (row.group && row.group.length > 20) return 'el grupo supera los 20 caracteres'
    return row
  })
}
