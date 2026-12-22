import type { AuditEntry } from '@/types'
export const ENTITY_LABEL: Record<string, string> = {
  labs: 'Laboratorio', class_schedules: 'Horario', lab_unavailability: 'Bloqueo', careers: 'Carrera', subjects: 'Materia',
  cultural_blocks: 'Bloque cultural', profiles: 'Usuario', reservation_requests: 'Reserva',
}
const ACTION: Record<string, string> = { insert: 'creó', update: 'cambió', delete: 'eliminó', access_link: 'generó un enlace de acceso para' }
const FIELD: Record<string, string> = {
  status: 'estado', name: 'nombre', full_name: 'nombre', code: 'código', capacity: 'capacidad', is_visible: 'visible', is_active: 'activa', role: 'rol',
  date: 'fecha', slot_id: 'horario', lab_id: 'laboratorio', subject_id: 'materia', group_label: 'grupo', attendees: 'asistentes', reason: 'motivo',
  rejection_reason: 'motivo del rechazo', justification_note: 'pedido de respaldo', building: 'edificio', floor: 'piso', room: 'aula', notes: 'notas',
  computers_count: 'computadoras', has_projector: 'proyector', software: 'software', extra_equipment: 'equipamiento', semester: 'semestre', privacy_accepted_at: 'aviso de privacidad',
  reservation_type: 'tipo',
}
const HIDDEN = new Set(['reviewed_by', 'reviewed_at', 'created_at', 'justification_requested_at', 'subject'])
const VALUE: Record<string, string> = { true: 'sí', false: 'no', pending: 'pendiente', approved: 'aprobada', rejected: 'rechazada', cancelled: 'cancelada', student: 'estudiante', professor: 'docente', lab_manager: 'gestor', admin: 'administrador' }
const show = (v: unknown) => (v === null || v === undefined ? 'vacío' : Array.isArray(v) ? v.join(', ') : VALUE[String(v)] ?? String(v))

export function auditSentence(e: AuditEntry): string {
  return `${ACTION[e.action] ?? e.action} ${e.action === 'access_link' ? '' : `${(ENTITY_LABEL[e.entity] ?? e.entity).toLowerCase()} `}${e.summary ?? ''}`.trim()
}
/** Readable changes. Identifiers and personal text are named, never printed. */
export function auditChanges(changes: AuditEntry['changes']): string[] {
  return Object.entries(changes ?? {}).filter(([k]) => !HIDDEN.has(k)).map(([key, value]) => {
    const name = FIELD[key] ?? key
    return Array.isArray(value) && value.length === 2 && !key.endsWith('_id') && !key.endsWith('_at') ? `${name}: ${show(value[0])}, ahora ${show(value[1])}` : name
  })
}
