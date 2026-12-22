import Link from '@/components/navigation-link'
import { CalendarClock, ChevronRight, ClipboardList, Plus } from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import { EmptyState, Pagination, readPage, SectionHeader, StatusChip } from '@/components/ui'
import { requireRole } from '@/lib/auth'
import { formatLongDate, formatShortDate, slotLabel, slotShort, STATUS_LABEL, todayLocal, TYPE_LABEL } from '@/lib/domain/labels'
import { createClient } from '@/lib/supabase/server'
import { listTimeSlots } from '@/services/labs'
import { countMyRequests, listMyRequests, listUpcoming, MY_REQUESTS_PAGE } from '@/services/requests'
import type { RequestStatus } from '@/types'

const STATUSES: RequestStatus[] = ['pending', 'approved', 'rejected', 'cancelled']
export default async function MyRequestsPage({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  const user = await requireRole('professor')
  const sp = await searchParams
  const status = STATUSES.find((s) => s === sp.status), page = readPage(sp.page)
  const db = await createClient()
  const [items, counts, upcoming, slots] = await Promise.all([listMyRequests(db, user.id, status, page), countMyRequests(db, user.id), listUpcoming(db, user.id, todayLocal()), listTimeSlots(db)])
  const all = Object.values(counts).reduce((a, b) => a + b, 0)
  const slot = (id: number) => slots.find((s) => s.id === id)!
  return (
    <AppShell user={user} title="Mis solicitudes">
      <SectionHeader title="Tus próximas reservas"><Link href="/availability" className="btn btn-primary"><Plus size={18} aria-hidden="true" />Nueva reserva</Link></SectionHeader>
      {upcoming.length === 0 ? <p className="px-4 pt-1 text-sm text-gray-600">No tienes reservas aprobadas por venir.</p>
        : <ul className="panel mx-4 mt-3 divide-y divide-gray-200" data-testid="upcoming">{upcoming.map((r) => <li key={r.id}><Link href={`/my-requests/${r.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50"><CalendarClock size={22} className="shrink-0 text-brand" aria-hidden="true" /><span className="min-w-0 flex-1 text-sm"><b className="block font-semibold">{formatLongDate(r.date)}, {slotLabel(slot(r.slot_id))}</b>{r.lab.name}</span><ChevronRight size={16} aria-hidden="true" /></Link></li>)}</ul>}
      <SectionHeader title="Historial" />
      <div className="filter-strip mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
        <Link href="/my-requests" aria-current={!status} className="chip">Todas {all}</Link>
        {STATUSES.map((s) => <Link key={s} href={`/my-requests?status=${s}`} aria-current={status === s} className="chip">{STATUS_LABEL[s]}s {counts[s]}</Link>)}
      </div>
      {items.length === 0 ? <EmptyState icon={<ClipboardList size={26} />} title="No hay solicitudes">{status ? 'No tienes solicitudes con este estado.' : 'Elige un bloque libre en Disponibilidad para enviar la primera.'}</EmptyState> : (
        <ul className="card-grid mt-3 px-4">
          {items.map((r) => (
            <li key={r.id}>
              <Link href={`/my-requests/${r.id}`} className="panel block p-4 hover:border-brand" data-testid={`request-${r.code}`}>
                <span className="flex items-center justify-between gap-2"><b className="font-semibold">{r.lab.name}</b><StatusChip status={r.status} /></span>
                <span className="block text-sm text-gray-600">{r.code}, {TYPE_LABEL[r.reservation_type].toLowerCase()}</span>
                <span className="mt-1 block text-sm">{formatShortDate(r.date)}, {slotShort(slot(r.slot_id))}</span><span className="block truncate text-sm text-gray-600">{r.reason}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} size={MY_REQUESTS_PAGE} total={status ? counts[status] : all} hrefFor={(p) => `/my-requests?${new URLSearchParams({ ...(status ? { status } : {}), page: String(p) })}`} />
    </AppShell>
  )
}
