import { z } from 'zod'
import { isValidIsoDate, RESERVATION_TYPES } from '@/lib/domain/labels'

/** Forms send strings: '' means "not set". */
const optionalText = (max: number) => z.string().trim().max(max, `Máximo ${max} caracteres`).transform((v) => v || null).nullish().transform((v) => v ?? null)
const text = (min: number, max: number, message: string) => z.string({ error: message }).trim().min(min, message).max(max, `Máximo ${max} caracteres`)
const integer = (min: number, max: number, message: string) => z.coerce.number({ error: message }).int(message).min(min, message).max(max, message)
/** An unchecked box is simply missing from the form. */
const checkbox = z.union([z.boolean(), z.literal('on')]).optional().transform((v) => v === true || v === 'on')
const list = z.string().max(1000, 'Máximo 1000 caracteres').optional().transform((v) => {
  const items = (v ?? '').split(/[,\n]/).map((s) => s.trim()).filter(Boolean)
  return items.length ? items : null
})
const uuid = (message = 'Selecciona una opción') => z.uuid(message)
const many = <T extends z.ZodType>(item: T, message: string) => z.preprocess((v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]), z.array(item).min(1, message).max(60))
const date = z.string({ error: 'Selecciona una fecha' }).refine(isValidIsoDate, 'Selecciona una fecha válida')
const slot = integer(1, 7, 'Selecciona un horario')
const weekday = integer(1, 7, 'Selecciona un día')

export const idSchema = z.object({ id: uuid() })
export const labSchema = z.object({
  id: uuid().optional(),
  code: z.string().trim().toUpperCase().regex(/^LAB-\d{2,3}$/, 'Usa el formato LAB-01').refine((v) => !/^LAB-0+$/.test(v), 'El número debe ser mayor a cero'),
  name: text(3, 80, 'Escribe el nombre del laboratorio'),
  building: text(1, 80, 'Escribe el edificio'), floor: text(1, 40, 'Escribe el piso'), room: text(1, 40, 'Escribe el aula o sala'),
  capacity: integer(1, 500, 'Indica una capacidad entre 1 y 500'),
  computers_count: z.preprocess((v) => (v === '' || v === undefined ? null : v), integer(0, 500, 'Indica un número entre 0 y 500').nullable()),
  has_projector: z.enum(['', 'yes', 'no']).optional().transform((v) => (v ? v === 'yes' : null)),
  software: list, extra_equipment: list,
  notes: optionalText(500),
  is_visible: checkbox,
})
export const visibilitySchema = z.object({ id: uuid(), visible: z.boolean() })

export const careerSchema = z.object({
  id: uuid().optional(),
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{2,12}$/, 'De 2 a 12 letras, números o guiones'),
  name: text(2, 120, 'Escribe el nombre de la carrera'),
})
export const subjectSchema = z.object({
  id: uuid().optional(), career_id: uuid('Selecciona una carrera'),
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,12}$/, 'De 3 a 12 letras, números o guiones'),
  name: text(2, 160, 'Escribe el nombre de la materia'),
  semester: z.preprocess((v) => (v === '' || v === undefined ? null : v), integer(1, 10, 'De 1 a 10').nullable()),
})
export const importSchema = z.object({ text: z.string().min(1, 'Selecciona un archivo o pega su contenido').max(400_000, 'El archivo es demasiado grande') })

export const classSchema = z.object({
  lab_id: uuid(), weekday, slots: many(slot, 'Selecciona al menos un horario'), original: slot.optional(),
  subject_id: uuid('Selecciona una materia'), group_label: optionalText(20),
})
export const classCellSchema = z.object({ lab_id: uuid(), weekday, slot_id: slot })
export const blockSchema = z.object({
  labs: many(uuid(), 'Selecciona al menos un laboratorio'), slots: many(slot, 'Selecciona al menos un horario'),
  from: date, to: date, reason: text(3, 120, 'Escribe el motivo del bloqueo'), skipWeekends: checkbox,
}).refine((v) => v.to >= v.from, { path: ['to'], message: 'La fecha final debe ser igual o posterior a la inicial' })
  .refine((v) => (Date.parse(v.to) - Date.parse(v.from)) / 86_400_000 <= 120, { path: ['to'], message: 'Bloquea como máximo 120 días a la vez' })
export const unblockSchema = z.object({ labs: many(uuid(), 'Selecciona al menos un laboratorio'), from: date, to: date })
  .refine((v) => v.to >= v.from, { path: ['to'], message: 'La fecha final debe ser igual o posterior a la inicial' })
export const blockCellSchema = z.object({ lab_id: uuid(), date, slot_id: slot })
export const culturalSchema = z.object({ weekday, slot_id: slot, label: text(2, 60, 'Escribe un nombre para el bloque') })
export const culturalCellSchema = z.object({ weekday, slot_id: slot })

export const inviteSchema = z.object({
  email: z.email('Escribe un correo válido').max(200).transform((v) => v.toLowerCase()),
  fullName: text(2, 120, 'Escribe el nombre completo'),
  role: z.enum(['professor', 'lab_manager', 'admin'], { error: 'Selecciona un rol' }),
})
export const recoverySchema = z.object({ email: z.email().max(200) })
export const userSchema = z.object({
  id: uuid(), full_name: text(2, 120, 'Escribe el nombre completo'),
  role: z.enum(['student', 'professor', 'lab_manager', 'admin'], { error: 'Selecciona un rol' }), is_active: checkbox,
})

export const staffReservationSchema = z.object({
  id: uuid().optional(), requester: z.union([z.literal(''), uuid('Selecciona un docente')]).optional().transform((v) => v || null),
  labId: uuid('Selecciona un laboratorio'), date, slotId: slot,
  type: z.enum(RESERVATION_TYPES as [string, ...string[]], { error: 'Selecciona el tipo de reserva' }),
  attendees: integer(1, 500, 'Indica el número de asistentes'), reason: text(1, 500, 'Escribe el motivo'),
})
export const reasonSchema = z.object({ id: uuid(), reason: text(1, 500, 'Debes indicar el motivo.') })

export const passwordSchema = z.string().min(12, 'Usa al menos 12 caracteres').max(72, 'Máximo 72 caracteres')
  .refine((v) => new Set(v).size >= 5, 'Usa una contraseña menos repetitiva')
