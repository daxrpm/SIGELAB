import { redirect } from 'next/navigation'
import { Ban, CalendarPlus } from 'lucide-react'
import { cancelRequestAction } from '@/actions/requests'
import { AppShell } from '@/components/app-shell'
import { ConfirmButton } from '@/components/confirm-button'
import { Details, Documents, History } from '@/components/request-details'
import { UploadDocument } from '@/components/upload-document'
import { Notice, StatusChip } from '@/components/ui'
import { requireRole } from '@/lib/auth'
import { formatDateTime, formatLongDate, isoWeekday, slotLabel, slotStarted, TYPE_LABEL } from '@/lib/domain/labels'
import { createClient } from '@/lib/supabase/server'
import { listCulturalBlocks } from '@/services/availability'
import { listTimeSlots } from '@/services/labs'
import { getRequestDetail } from '@/services/requests'

export default async function RequestDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole('professor')
  const { id } = await params
  const db = await createClient()
  const [detail, slots, cultural] = await Promise.all([getRequestDetail(db, id), listTimeSlots(db), listCulturalBlocks(db)])
  // RLS returns nothing for other professors' requests: indistinguishable from "not found" on purpose
  if (!detail || detail.request.requester_id !== user.id) redirect('/restricted?from=own')
  const { request: r, history, documents } = detail
  const slot = slots.find((s) => s.id === r.slot_id)!
  const block = cultural.find((c) => c.weekday === isoWeekday(r.date) && c.slot_id === r.slot_id)
  const needs = r.status === 'pending' && documents.length === 0 && (r.justification_note || block)
  return (
    <AppShell contentWidth="narrow" user={user} title={r.code} back="/my-requests">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4">
        <div><h2 className="text-xl font-bold">{r.lab.name}</h2><p className="text-sm text-gray-600">{formatLongDate(r.date)}, {slotLabel(slot)}</p></div><StatusChip status={r.status} />
      </div>
      {r.rejection_reason && <div className="m-4" data-testid="rejection-reason"><Notice tone="error" title="Motivo del rechazo">{r.rejection_reason}</Notice></div>}
      {needs && <div className="m-4"><Notice tone="warning" title="Falta un documento de respaldo">{r.justification_note ?? `Ocupa el bloque «${block!.label}»: adjunta la autorización para que se pueda aprobar.`}</Notice></div>}
      {r.status === 'approved' && <div className="px-4 pt-4"><a href={`/my-requests/${id}/calendario`} className="btn btn-primary" download><CalendarPlus size={18} aria-hidden="true" />Agregar a mi calendario</a><p className="field-hint">Incluye recordatorios un día y 15 minutos antes.</p></div>}
      <h2 className="mt-5 px-4 font-bold">Datos de la solicitud</h2>
      <Details rows={[['Tipo de reserva', TYPE_LABEL[r.reservation_type]], ['Asistentes', `${r.attendees} de ${r.lab.capacity} personas`], ['Registrada', formatDateTime(r.created_at)], ['Motivo', r.reason]]} />
      <h2 className="mt-5 px-4 font-bold">Documentos de respaldo</h2>
      {documents.length > 0 ? <Documents items={documents} /> : r.status !== 'pending' && <p className="px-4 pt-1 text-sm text-gray-600">No adjuntaste documentos.</p>}
      {r.status === 'pending' && documents.length < 3 && <div className="px-4 pt-3"><UploadDocument requestId={r.id} /></div>}
      <h2 className="mt-5 px-4 font-bold">Seguimiento</h2>
      <History items={history} />
      {(r.status === 'pending' || (r.status === 'approved' && !slotStarted(r.date, slot.end_time))) && <div className="px-4 pb-4"><ConfirmButton action={cancelRequestAction} values={{ id: r.id }} label="Cancelar solicitud" title={`Cancelar ${r.code}`} confirm="Sí, cancelar" success="Solicitud cancelada" icon={<Ban size={16} aria-hidden="true" />}>El horario quedará libre para otras personas. Si cambias de idea, tendrás que enviar una solicitud nueva.</ConfirmButton></div>}
    </AppShell>
  )
}
