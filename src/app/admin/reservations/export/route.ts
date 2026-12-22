import { requireStaff } from '@/lib/auth'
import { toCsv } from '@/lib/domain/csv'
import { slotShort, STATUS_LABEL, todayLocal, TYPE_LABEL } from '@/lib/domain/labels'
import { createClient } from '@/lib/supabase/server'
import { listTimeSlots } from '@/services/labs'
import { searchReservations } from '@/services/management'
import type { RequestStatus } from '@/types'

const PAGE = 100, MAX_PAGES = 50

/** Same filters as the list on screen. */
export async function GET(request: Request) {
  await requireStaff()
  const sp = new URL(request.url).searchParams
  const db = await createClient()
  const status = sp.get('status')
  const lab = sp.get('lab') ?? undefined
  const search = {
    status: status && status in STATUS_LABEL ? (status as RequestStatus) : undefined, lab: lab && /^[0-9a-f-]{36}$/i.test(lab) ? lab : undefined,
    conflicts: sp.get('conflicts') === '1', q: sp.get('q')?.slice(0, 100), scope: sp.get('scope') === 'upcoming' ? 'upcoming' as const : 'all' as const, size: PAGE,
  }
  const slots = new Map((await listTimeSlots(db)).map((s) => [s.id, slotShort(s)]))
  const lines: (string | number | null)[][] = [['Código', 'Laboratorio', 'Fecha', 'Horario', 'Solicitante', 'Correo', 'Tipo', 'Asistentes', 'Motivo', 'Estado', 'Motivo del rechazo']]
  let complete = false
  for (let page = 1; page <= MAX_PAGES; page++) {
    const { rows, total } = await searchReservations(db, { ...search, page })
    for (const r of rows) lines.push([r.code, r.lab_name, r.date, slots.get(r.slot_id) ?? '', r.requester_name, r.requester_email, TYPE_LABEL[r.reservation_type], r.attendees, r.reason, STATUS_LABEL[r.status], r.rejection_reason])
    if (page * PAGE >= total) { complete = true; break }
  }
  if (!complete) lines.push([`EXPORTACIÓN INCOMPLETA: solo se incluyen ${PAGE * MAX_PAGES} reservas. Filtra por laboratorio, estado o fechas y exporta por partes.`])
  return new Response(toCsv(lines), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="reservas-${todayLocal()}.csv"`, 'Cache-Control': 'private, no-store' } })
}
