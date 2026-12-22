'use client'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { BellRing, CalendarClock, CheckCircle2, FileText, XCircle } from 'lucide-react'
import { markNotificationsReadAction } from '@/actions/notifications'
import { Modal } from '@/components/modal'
import type { AppNotification, NotificationKind } from '@/types'

const LOOK: Partial<Record<NotificationKind, { title: string; icon: typeof BellRing; tone: string }>> = {
  approved: { title: 'Tu reserva está confirmada', icon: CheckCircle2, tone: 'bg-green-50 text-green-700' },
  rejected: { title: 'Tu solicitud no fue aprobada', icon: XCircle, tone: 'bg-red-50 text-red-700' },
  cancelled: { title: 'Se canceló tu reserva', icon: XCircle, tone: 'bg-red-50 text-red-700' },
  justification: { title: 'Falta un documento', icon: FileText, tone: 'bg-orange-50 text-orange-700' },
  reminder: { title: 'Tienes una reserva pronto', icon: CalendarClock, tone: 'bg-blue-50 text-blue-700' },
}
const DEFAULT = { title: 'Hay cambios en tu reserva', icon: BellRing, tone: 'bg-blue-50 text-blue-700' }

/** Decisions and reminders the teacher has not seen yet. Closing it marks them as read. */
export function NoticeDialog({ items }: { items: AppNotification[] }) {
  const router = useRouter()
  const [open, setOpen] = useState(true)
  const [, start] = useTransition()
  if (!open) return null
  const dismiss = (href?: string) => {
    setOpen(false)
    start(async () => { await markNotificationsReadAction(items.map((n) => n.id)); if (href) router.push(href) })
  }
  const only = items.length === 1 ? items[0] : null
  return (
    <Modal title={only ? (LOOK[only.kind] ?? DEFAULT).title : 'Novedades en tus reservas'} onClose={() => dismiss()}>
      <ul className="space-y-3" data-testid="notices">
        {items.map((n) => { const look = LOOK[n.kind] ?? DEFAULT; const Icon = look.icon
          return <li key={n.id} className="flex gap-3">
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${look.tone}`}><Icon size={20} aria-hidden="true" /></span>
            <div className="min-w-0 flex-1">{!only && <p className="text-sm font-semibold">{look.title}</p>}<p className="text-sm text-gray-700">{n.message}</p>
              {n.request_id && <button type="button" onClick={() => dismiss(`/my-requests/${n.request_id}`)} className="mt-1 min-h-8 text-sm font-semibold text-brand underline">Ver detalle</button>}</div>
          </li> })}
      </ul>
      <div className="mt-5 flex justify-end"><button type="button" onClick={() => dismiss()} className="btn btn-primary">Entendido</button></div>
    </Modal>
  )
}
