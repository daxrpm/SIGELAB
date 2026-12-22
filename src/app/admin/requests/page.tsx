import Link from '@/components/navigation-link'
import { Inbox } from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import { EmptyState, Pagination, readPage, SectionHeader } from '@/components/ui'
import { requireStaff } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { listLabs, listTimeSlots } from '@/services/labs'
import { searchReservations } from '@/services/management'
import { ReviewCard } from './review-card'

const VIEWS = { all: 'Por revisar', conflicts: 'Con conflicto', soon: 'Para hoy o mañana' } as const
const SIZE = 12

export default async function AdminRequestsPage({ searchParams }: { searchParams: Promise<{ view?: string; page?: string; lab?: string }> }) {
  const user = await requireStaff()
  const sp = await searchParams
  const view = sp.view === 'conflicts' || sp.view === 'soon' ? sp.view : 'all'
  const page = readPage(sp.page)
  const db = await createClient()
  const [labs, slots] = await Promise.all([listLabs(db), listTimeSlots(db)])
  const lab = labs.find((l) => l.id === sp.lab)
  const base = { status: 'pending' as const, lab: lab?.id }
  const [all, filtered] = await Promise.all([
    searchReservations(db, { ...base, page: view === 'all' ? page : 1, size: SIZE }),
    view === 'all' ? null : searchReservations(db, { ...base, conflicts: view === 'conflicts', scope: view === 'soon' ? 'soon' : 'all', page, size: SIZE }),
  ])
  const shown = filtered ?? all
  const counts = { all: all.counts.pending, conflicts: all.counts.pending_conflicts, soon: all.counts.pending_soon }
  const href = (v: string, p = 1) => `/admin/requests?${new URLSearchParams({ view: v, ...(lab ? { lab: lab.id } : {}), ...(p > 1 ? { page: String(p) } : {}) })}`
  const stat = (v: keyof typeof VIEWS, label: string) => <Link href={href(v)} aria-current={view === v ? 'page' : undefined} data-testid={`stat-${v}`}><b>{counts[v]}</b><span>{label}</span></Link>
  return (
    <AppShell user={user} title="Solicitudes">
      <div className="panel stat-strip stat-strip--3 mx-4 mt-4" data-testid="summary">
        {stat('all', 'Pendientes de revisión')}{stat('conflicts', 'Con conflicto')}{stat('soon', 'Para hoy o mañana')}
      </div>
      <SectionHeader title={lab ? `${VIEWS[view]} en ${lab.name}` : VIEWS[view]} description="Primero las fechas más próximas.">
        {lab && <Link href={`/admin/requests?view=${view}`} className="btn btn-plain btn-sm">Ver todos los laboratorios</Link>}
      </SectionHeader>
      {shown.rows.length === 0 ? <EmptyState icon={<Inbox size={26} />} title={view === 'all' ? 'No hay solicitudes pendientes' : 'Nada en esta lista'}>{view === 'all' ? 'Cuando los docentes envíen solicitudes aparecerán aquí.' : 'Las solicitudes pendientes no cumplen este criterio.'}</EmptyState> : (
        <ul className="card-grid catalog-grid mt-3 px-4">
          {shown.rows.map((r) => <li key={r.id}><ReviewCard r={r} slot={slots.find((s) => s.id === r.slot_id)!} /></li>)}
        </ul>
      )}
      <Pagination page={page} total={shown.total} size={SIZE} hrefFor={(p) => href(view, p)} />
    </AppShell>
  )
}
