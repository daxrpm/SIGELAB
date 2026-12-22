import Link from '@/components/navigation-link'
import Form from 'next/form'
import { CalendarPlus, Download, History, Search } from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import { AutoSubmitSelect } from '@/components/auto-submit-select'
import { ConflictChip, EmptyState, Pagination, readPage, SectionHeader, StatusChip } from '@/components/ui'
import { requireStaff } from '@/lib/auth'
import { formatShortDate, slotShort, STATUS_LABEL, TYPE_LABEL } from '@/lib/domain/labels'
import { createClient } from '@/lib/supabase/server'
import { listLabs, listTimeSlots } from '@/services/labs'
import { searchReservations } from '@/services/management'
import type { RequestStatus } from '@/types'

const STATUSES: RequestStatus[] = ['pending', 'approved', 'rejected', 'cancelled']
const SIZE = 25
type Search = { lab?: string; status?: string; conflicts?: string; q?: string; scope?: string; page?: string }

export default async function AdminReservationsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const user = await requireStaff()
  const sp = await searchParams
  const db = await createClient()
  const [labs, slots] = await Promise.all([listLabs(db), listTimeSlots(db)])
  const status = STATUSES.find((s) => s === sp.status)
  const lab = labs.find((l) => l.id === sp.lab)
  const conflicts = sp.conflicts === '1', upcoming = sp.scope === 'upcoming'
  const q = (sp.q ?? '').slice(0, 100), page = readPage(sp.page)
  const { rows, total, counts } = await searchReservations(db, { lab: lab?.id, status, conflicts, q, scope: upcoming ? 'upcoming' : 'all', newestFirst: !upcoming, page, size: SIZE })
  const current = { lab: lab?.id, status, conflicts: conflicts ? '1' : undefined, scope: upcoming ? 'upcoming' : undefined, q: q || undefined }
  const query = (o: Record<string, string | undefined>) => {
    const p = new URLSearchParams()
    Object.entries({ ...current, ...o }).forEach(([k, v]) => v && p.set(k, v))
    return p.toString()
  }
  const href = (o: Record<string, string | undefined>) => `/admin/reservations?${query(o)}`
  const filtered = Object.values(current).some(Boolean)
  return (
    <AppShell user={user} title="Reservas">
      <SectionHeader title={lab?.name ?? 'Todas las reservas'} description={`${total} ${total === 1 ? 'registro' : 'registros'}`}>
        <a href={`/admin/reservations/export?${query({})}`} className="btn btn-plain" download><Download size={18} aria-hidden="true" />Exportar CSV</a>
        <Link href="/admin/reservations/new" className="btn btn-primary"><CalendarPlus size={18} aria-hidden="true" />Asignar reserva</Link>
      </SectionHeader>
      <Form action="/admin/reservations" className="mt-3 grid gap-2 px-4 md:grid-cols-[2fr_1fr_1fr]" role="search">
        <label className="field">Buscar<input type="search" name="q" defaultValue={q} placeholder="Docente, motivo o código" className="input" /></label>
        <label className="field">Laboratorio<AutoSubmitSelect name="lab" label="Laboratorio" defaultValue={lab?.id ?? ''} className="input"><option value="">Todos</option>{labs.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</AutoSubmitSelect></label>
        <label className="field">Fechas<AutoSubmitSelect name="scope" label="Fechas" defaultValue={upcoming ? 'upcoming' : ''} className="input"><option value="">Todas</option><option value="upcoming">Desde hoy</option></AutoSubmitSelect></label>
        {status && <input type="hidden" name="status" value={status} />}
        {conflicts && <input type="hidden" name="conflicts" value="1" />}
      </Form>
      <div className="filter-strip mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
        <Link href={href({ status: undefined })} aria-current={!status} className="chip">Todas <span data-testid="count-all">{counts.all}</span></Link>
        {STATUSES.map((s) => <Link key={s} href={href({ status: s })} aria-current={status === s} className="chip">{STATUS_LABEL[s]}s <span data-testid={`count-${s}`}>{counts[s]}</span></Link>)}
        <Link href={href({ conflicts: conflicts ? undefined : '1' })} aria-current={conflicts} data-testid="only-conflicts" className="chip">Con conflicto <span>{counts.conflicts}</span></Link>
      </div>
      {rows.length === 0 ? (filtered
        ? <EmptyState icon={<Search size={26} />} title="Sin resultados">Ninguna reserva coincide con los filtros. <Link href="/admin/reservations" className="font-semibold text-brand underline">Quitar filtros</Link></EmptyState>
        : <EmptyState icon={<History size={26} />} title="No existen reservas registradas">Asigna la primera o espera las solicitudes de los docentes.</EmptyState>
      ) : (
        <div className="panel mx-4 mt-3 overflow-hidden">
          <table className="data-table data-table--stack">
            <thead><tr><th scope="col">Reserva</th><th scope="col">Fecha</th><th scope="col">Solicitante</th><th scope="col">Tipo</th><th scope="col">Estado</th></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.id} data-testid={`row-${r.code}`}>
              <td><Link href={`/admin/reservations/${r.id}`} className="font-semibold text-brand underline-offset-2 hover:underline">{r.lab_name}</Link><span className="block text-xs text-gray-600">{r.code}</span></td>
              <td data-label="Fecha" className="whitespace-nowrap">{formatShortDate(r.date)}, {slotShort(slots.find((s) => s.id === r.slot_id)!)}</td>
              <td data-label="Solicitante"><span><span>{r.requester_name}</span><span className="line-clamp-1 max-w-sm text-xs text-gray-600">{r.reason}</span></span></td>
              <td data-label="Tipo">{TYPE_LABEL[r.reservation_type]}</td>
              <td><span className="flex flex-wrap gap-1"><StatusChip status={r.status} />{r.has_conflict && <ConflictChip />}</span></td>
            </tr>)}</tbody>
          </table>
        </div>
      )}
      <Pagination page={page} total={total} size={SIZE} hrefFor={(p) => href({ page: String(p) })} />
    </AppShell>
  )
}
