import { requireRole } from '@/lib/auth'
import { toIcs } from '@/lib/domain/ics'
import { TYPE_LABEL } from '@/lib/domain/labels'
import { locationLabel } from '@/lib/domain/laboratories'
import { createClient } from '@/lib/supabase/server'
import { getLab, listTimeSlots } from '@/services/labs'
import { getRequestDetail } from '@/services/requests'

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole('professor')
  const db = await createClient()
  const detail = await getRequestDetail(db, (await params).id)
  if (!detail || detail.request.requester_id !== user.id || detail.request.status !== 'approved') return new Response('Reserva no disponible.', { status: 404 })
  const r = detail.request
  const [lab, slots] = await Promise.all([getLab(db, r.lab_id), listTimeSlots(db)])
  const slot = slots.find((s) => s.id === r.slot_id)!
  const ics = toIcs({ uid: r.id, date: r.date, start: slot.start_time, end: slot.end_time, title: `${TYPE_LABEL[r.reservation_type]} en ${r.lab.name}`, location: lab ? locationLabel(lab) : r.lab.name, description: `${r.code}. ${r.reason}` })
  return new Response(ics, { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': `attachment; filename="${r.code}.ics"`, 'Cache-Control': 'private, no-store' } })
}
