export type Role = 'student' | 'professor' | 'lab_manager' | 'admin'
export type RequestStatus = 'pending' | 'approved' | 'rejected' | 'cancelled'
export type ReservationType = 'class_recovery' | 'exam' | 'cultural_event' | 'other'
export type SlotStatus = 'free' | 'requested' | 'reserved' | 'class' | 'unavailable'
export type NotificationKind = 'info' | 'new_request' | 'approved' | 'rejected' | 'cancelled' | 'changed' | 'justification' | 'document' | 'reminder'

export interface SessionUser { id: string; email: string; fullName: string; role: Role; isActive: boolean; privacyAcceptedAt: string | null }
/** Public pages accept visitors without an account. */
export type Viewer = SessionUser | null

export interface Lab {
  id: string; code: string; name: string; building: string; floor: string; room: string
  capacity: number
  computers_count: number | null; has_projector: boolean | null
  software: string[] | null; extra_equipment: string[] | null
  is_visible: boolean
}
export interface ManagedLab extends Lab { notes: string | null }
export interface TimeSlot { id: number; start_time: string; end_time: string }
export interface AvailabilityCell { lab_id: string; slot_id: number; status: SlotStatus; reserved_code: string | null }
export interface CulturalBlock { weekday: number; slot_id: number; label: string }

export interface Career { id: string; code: string; name: string }
export interface Subject { id: string; career_id: string; code: string; name: string; semester: number | null }
export interface ScheduleEntry {
  weekday: number; slot_id: number; subject_id: string | null; subject_code: string | null
  subject_name: string; career_code: string | null; group_label: string | null
}
export interface LabBlock { lab_id: string; date: string; slot_id: number; reason: string | null }

export interface ReservationRequest {
  id: string; code: string; requester_id: string; lab_id: string; date: string; slot_id: number
  reservation_type: ReservationType; attendees: number; reason: string; status: RequestStatus
  rejection_reason: string | null; reviewed_at: string | null; created_at: string
  justification_note: string | null
}
export interface RequestWithLab extends ReservationRequest { lab: Pick<Lab, 'id' | 'code' | 'name' | 'capacity'> }
export interface StatusHistoryEntry { id: string; from_status: RequestStatus | null; to_status: RequestStatus; reason: string | null; changed_at: string }
export interface RequestDocument { id: string; request_id: string; path: string; file_name: string; size_bytes: number; created_at: string }
export interface AdminReservation {
  id: string; code: string; requester_id: string; requester_name: string; requester_email: string
  lab_id: string; lab_name: string; lab_code: string
  date: string; slot_id: number; reservation_type: ReservationType; attendees: number; reason: string
  status: RequestStatus; rejection_reason: string | null; created_at: string
  has_conflict: boolean; is_blocked: boolean; is_cultural: boolean
  justification_note: string | null; documents: number
}
export type ReservationCounts = Record<'all' | RequestStatus | 'conflicts' | 'pending_conflicts' | 'pending_soon', number>
export interface ReservationPage { total: number; counts: ReservationCounts; rows: AdminReservation[] }
export interface UsageRow { lab_id: string; lab_code: string; lab_name: string; approved: number; pending: number; attendees: number; class_blocks: number }
export interface ManagedUser {
  id: string; email: string; full_name: string; role: Role; is_active: boolean
  created_at: string; last_sign_in_at: string | null; is_pending: boolean
}
export interface AuditEntry {
  id: number; at: string; actor_name: string | null; action: string; entity: string; entity_id: string | null
  summary: string | null; changes: Record<string, unknown> | null
}
export interface AppNotification { id: string; request_id: string | null; kind: NotificationKind; message: string; read: boolean; created_at: string }
export type ActionResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: string; fieldErrors?: Record<string, string> }
