import { notFound } from 'next/navigation'
import { Ban, Pencil, Trash2 } from 'lucide-react'
import { deleteReservationAction, staffCancelAction } from '@/actions/requests'
import { AppShell } from '@/components/app-shell'
import { ConfirmButton } from '@/components/confirm-button'
import Link from '@/components/navigation-link'
import { Details, Documents, History } from '@/components/request-details'
import { ConflictChip, Notice, StatusChip } from '@/components/ui'
import { requireStaff } from '@/lib/auth'
import { formatDateTime, formatLongDate, slotLabel, slotStarted, TYPE_LABEL } from '@/lib/domain/labels'
import { createClient } from '@/lib/supabase/server'
import { listTimeSlots } from '@/services/labs'
import { getReservation } from '@/services/management'
import { listDocuments, listHistory } from '@/services/requests'
import { ReviewActions } from '../../requests/review-actions'

export default async function ReservationPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireStaff()
  const { id } = await params
  const db = await createClient()
  const r = await getReservation(db, id)
  if (!r) notFound()
  const [slots, documents, history] = await Promise.all([listTimeSlots(db), listDocuments(db, id), listHistory(db, id)])
  const slot = slots.find((s) => s.id === r.slot_id)!
  const open = r.status === 'pending' || (r.status === 'approved' && !slotStarted(r.date, slot.end_time)) // what already took place stays as it was
  return (
    <AppShell user={user} title={r.code} back={r.status === 'pending' ? '/admin/requests' : '/admin/reservations'} contentWidth="narrow">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4">
        <div><h2 className="text-xl font-bold">{r.lab_name}</h2><p className="text-sm text-gray-600">{formatLongDate(r.date)}, {slotLabel(slot)}</p></div>
        <span className="flex flex-wrap gap-1"><StatusChip status={r.status} />{(r.has_conflict || r.is_blocked) && <ConflictChip blocked={r.is_blocked} />}</span>
      </div>
      {r.status === 'pending' && <div className="panel m-4 p-4"><ReviewActions r={r} slot={slot} /></div>}
      {r.rejection_reason && <div className="m-4"><Notice tone="error" title="Motivo del rechazo">{r.rejection_reason}</Notice></div>}
      {r.justification_note && r.status === 'pending' && <div className="m-4"><Notice tone={documents.length ? 'ok' : 'warning'} title={documents.length ? 'El docente respondió al pedido de respaldo' : 'Esperando el documento de respaldo'}>{r.justification_note}</Notice></div>}
      <h2 className="mt-5 px-4 font-bold">Datos de la reserva</h2>
      <Details rows={[
        ['Solicitante', <span key="r">{r.requester_name}<a className="block font-normal text-brand underline" href={`mailto:${r.requester_email}`}>{r.requester_email}</a></span>],
        ['Tipo', TYPE_LABEL[r.reservation_type]], ['Asistentes', r.attendees], ['Registrada', formatDateTime(r.created_at)], ['Motivo', r.reason],
      ]} />
      <h2 className="mt-5 px-4 font-bold">Documentos de respaldo</h2>
      {documents.length ? <Documents items={documents} /> : <p className="px-4 pt-1 text-sm text-gray-600">El docente no adjuntó documentos.</p>}
      <h2 className="mt-5 px-4 font-bold">Seguimiento</h2>
      <History items={history} />
      <div className="flex flex-wrap gap-2 px-4 pb-4 pt-2">
        {open && <Link href={`/admin/reservations/${id}/edit`} className="btn btn-plain"><Pencil size={16} aria-hidden="true" />Editar o mover</Link>}
        {open && <ConfirmButton action={staffCancelAction} values={{ id }} label="Cancelar reserva" title={`Cancelar ${r.code}`} confirm="Cancelar reserva" success="Reserva cancelada. Se avisó al docente." icon={<Ban size={16} aria-hidden="true" />} reason={{ label: 'Motivo de la cancelación', hint: 'El docente lo verá en el seguimiento.' }} />}
        {user.role === 'admin' && <ConfirmButton action={deleteReservationAction} values={{ id }} label="Eliminar" title={`Eliminar ${r.code}`} confirm="Eliminar definitivamente" success="Reserva eliminada" icon={<Trash2 size={16} aria-hidden="true" />} redirectTo="/admin/reservations">
          Se borran la reserva, su seguimiento y sus documentos. No se puede deshacer. Para conservar el registro, cancélala.
        </ConfirmButton>}
      </div>
    </AppShell>
  )
}
