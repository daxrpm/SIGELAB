import { Check, FileQuestion, X } from 'lucide-react'
import { approveRequestAction, rejectRequestAction, requestJustificationAction } from '@/actions/requests'
import { ActionButton } from '@/components/action-button'
import { ConfirmButton } from '@/components/confirm-button'
import { slotStarted } from '@/lib/domain/labels'
import type { AdminReservation, TimeSlot } from '@/types'

/** Why a pending request cannot be approved right now, in words the manager can act on. */
export function approvalBlock(r: AdminReservation, slot: TimeSlot): string | null {
  if (slotStarted(r.date, slot.end_time)) return 'El horario solicitado ya pasó. Edita la solicitud para moverla a otra fecha o recházala.'
  if (r.is_blocked) return 'El laboratorio ya tiene clase, un bloqueo u otra reserva aprobada en ese horario. Edita la solicitud para moverla o recházala.'
  if (r.is_cultural && r.documents === 0) return 'Ocupa el bloque cultural: necesita el documento de autorización. Pide el respaldo al docente.'
  return null
}
export function ReviewActions({ r, slot }: { r: AdminReservation; slot: TimeSlot }) {
  const block = approvalBlock(r, slot)
  return (
    <div className="space-y-3">
      {block && <p className="rounded-lg bg-orange-50 p-2.5 text-sm text-orange-900" data-testid="approval-block">{block}</p>}
      <div className="flex flex-wrap gap-2">
        <ActionButton action={approveRequestAction} values={{ id: r.id }} success={`Solicitud ${r.code} aprobada`} disabled={!!block} className="btn btn-primary flex-1"><Check size={16} aria-hidden="true" />Aprobar</ActionButton>
        <ConfirmButton action={rejectRequestAction} values={{ id: r.id }} label="Rechazar" title={`Rechazar ${r.code}`} confirm="Confirmar rechazo" success={`Solicitud ${r.code} rechazada`}
          icon={<X size={16} aria-hidden="true" />} className="btn btn-danger-plain flex-1" reason={{ label: 'Motivo del rechazo', hint: 'El docente lo verá en su solicitud.' }} />
        <ConfirmButton action={requestJustificationAction} values={{ id: r.id }} label={r.justification_note ? 'Volver a pedir respaldo' : 'Pedir respaldo'} title={`Pedir respaldo para ${r.code}`} confirm="Enviar pedido" success="Se avisó al docente"
          icon={<FileQuestion size={16} aria-hidden="true" />} className="btn btn-plain w-full" danger={false} reason={{ label: '¿Qué documento necesitas?', hint: 'Por ejemplo: oficio en Quipux o permiso del subdecanato, en PDF.' }} />
      </div>
    </div>
  )
}
