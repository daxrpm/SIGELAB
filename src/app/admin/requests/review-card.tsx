import { CalendarDays, Paperclip, Users } from 'lucide-react'
import Link from '@/components/navigation-link'
import { ConflictChip } from '@/components/ui'
import { formatShortDate, slotLabel, TYPE_LABEL } from '@/lib/domain/labels'
import type { AdminReservation, TimeSlot } from '@/types'
import { ReviewActions } from './review-actions'

export function ReviewCard({ r, slot }: { r: AdminReservation; slot: TimeSlot }) {
  return (
    <article data-testid={`review-${r.code}`} className="panel flex h-full flex-col gap-3 p-4">
      <div className="flex-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold"><Link href={`/admin/reservations/${r.id}`} className="underline-offset-2 hover:underline">{r.lab_name}</Link></h3>
          {(r.is_blocked || r.has_conflict) && <ConflictChip blocked={r.is_blocked} />}
        </div>
        <p className="text-sm text-gray-600">{r.code}, {r.requester_name}</p>
        <p className="mt-2 line-clamp-3 text-sm">{r.reason}</p>
        <ul className="mt-2 flex flex-wrap gap-1.5">
          <li className="tag"><CalendarDays size={13} aria-hidden="true" />{formatShortDate(r.date)}, {slotLabel(slot)}</li>
          <li className="tag">{TYPE_LABEL[r.reservation_type]}</li>
          <li className="tag"><Users size={13} aria-hidden="true" />{r.attendees} asistentes</li>
          {r.documents > 0 && <li className="tag !bg-green-50 !text-green-800"><Paperclip size={13} aria-hidden="true" />{r.documents} {r.documents === 1 ? 'documento' : 'documentos'}</li>}
          {r.justification_note && r.documents === 0 && <li className="tag !bg-orange-50 !text-orange-800">Esperando respaldo</li>}
        </ul>
      </div>
      <ReviewActions r={r} slot={slot} />
    </article>
  )
}
