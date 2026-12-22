import Link from '@/components/navigation-link'
import { CalendarPlus, CalendarRange, FlaskConical, Inbox, UserPlus } from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import { ConflictChip, EmptyState, SectionHeader } from '@/components/ui'
import { requireStaff } from '@/lib/auth'
import { addDays, formatLongDate, formatShortDate, isValidIsoDate, slotShort, todayLocal, TYPE_LABEL } from '@/lib/domain/labels'
import { createClient } from '@/lib/supabase/server'
import { listTimeSlots } from '@/services/labs'
import { searchReservations, usageReport } from '@/services/management'

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const user = await requireStaff()
  const sp = await searchParams
  const today = todayLocal()
  const from = isValidIsoDate(sp.from) ? sp.from : `${today.slice(0, 7)}-01`
  const requested = isValidIsoDate(sp.to) ? sp.to : addDays(from, 30)
  const to = requested < from || requested > addDays(from, 366) ? addDays(from, 30) : requested
  const db = await createClient()
  const [pending, confirmed, upcoming, slots, usage] = await Promise.all([
    searchReservations(db, { status: 'pending', size: 5 }),
    searchReservations(db, { status: 'approved', scope: 'soon', size: 12 }),
    searchReservations(db, { scope: 'upcoming', size: 1 }),
    listTimeSlots(db), usageReport(db, from, to),
  ])
  const slotText = (id: number) => slotShort(slots.find((s) => s.id === id)!)
  const max = Math.max(1, ...usage.map((u) => Number(u.approved)))
  const used = usage.filter((u) => Number(u.approved) + Number(u.pending) + Number(u.class_blocks) > 0)
  const byDay = [today, addDays(today, 1)].map((d) => ({ date: d, rows: confirmed.rows.filter((r) => r.date === d) }))
  const c = pending.counts
  return (
    <AppShell user={user} title="Inicio">
      <SectionHeader title={formatLongDate(today)}>
        <Link href="/admin/reservations/new" className="btn btn-primary"><CalendarPlus size={18} aria-hidden="true" />Asignar reserva</Link>
      </SectionHeader>
      <div className="panel stat-strip mx-4 mt-4 md:!grid-cols-4" data-testid="summary">
        <Link href="/admin/requests"><b>{c.pending}</b><span>Pendientes de revisión</span></Link>
        <Link href="/admin/requests?view=conflicts"><b className={c.pending_conflicts ? 'text-red-700' : ''}>{c.pending_conflicts}</b><span>Con conflicto</span></Link>
        <Link href="/admin/requests?view=soon"><b className={c.pending_soon ? 'text-orange-700' : ''}>{c.pending_soon}</b><span>Para hoy o mañana</span></Link>
        <Link href="/admin/reservations?status=approved&scope=upcoming"><b>{upcoming.counts.approved}</b><span>Aprobadas desde hoy</span></Link>
      </div>

      <div className="mt-4 grid gap-4 px-4 lg:grid-cols-2">
        <section className="panel min-w-0" aria-labelledby="by-review">
          <div className="flex items-center justify-between px-4 pt-3"><h2 id="by-review" className="font-bold">Por revisar</h2><Link href="/admin/requests" className="min-h-9 py-2 text-sm font-semibold text-brand underline">Ver todas</Link></div>
          {pending.rows.length === 0 ? <EmptyState icon={<Inbox size={26} />} title="Todo revisado">Las solicitudes nuevas aparecerán aquí.</EmptyState>
            : <ul className="divide-y divide-gray-200">{pending.rows.map((r) => <li key={r.id}><Link href={`/admin/reservations/${r.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-gray-50">
              <span className="min-w-0"><span className="block truncate text-sm font-semibold">{r.lab_name}</span><span className="block truncate text-sm text-gray-600">{r.requester_name}, {TYPE_LABEL[r.reservation_type].toLowerCase()}</span></span>
              <span className="shrink-0 text-right text-sm">{formatShortDate(r.date)}<span className="block text-gray-600">{slotText(r.slot_id)}</span>{(r.has_conflict || r.is_blocked) && <ConflictChip blocked={r.is_blocked} />}</span>
            </Link></li>)}</ul>}
        </section>
        <section className="panel min-w-0" aria-labelledby="next">
          <div className="flex items-center justify-between px-4 pt-3"><h2 id="next" className="font-bold">Reservas de hoy y mañana</h2><Link href="/availability" className="min-h-9 py-2 text-sm font-semibold text-brand underline">Ver disponibilidad</Link></div>
          {byDay.map(({ date, rows }, i) => <div key={date} className="px-4 pb-3">
            <h3 className="mt-2 text-sm font-semibold text-gray-600">{i ? 'Mañana' : 'Hoy'}</h3>
            {rows.length === 0 ? <p className="py-1 text-sm text-gray-600">Sin reservas aprobadas.</p>
              : <ul>{rows.map((r) => <li key={r.id}><Link href={`/admin/reservations/${r.id}`} className="flex gap-3 rounded-lg py-1.5 text-sm hover:bg-gray-50"><span className="w-24 shrink-0 tabular-nums text-gray-600">{slotText(r.slot_id)}</span><span className="min-w-0 truncate"><b className="font-semibold">{r.lab_name}</b> {r.requester_name}</span></Link></li>)}</ul>}
          </div>)}
        </section>
      </div>

      <section className="panel mx-4 mt-4 p-4" aria-labelledby="usage">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><h2 id="usage" className="font-bold">Uso de los laboratorios</h2><p className="text-sm text-gray-600">Reservas aprobadas del {formatShortDate(from)} al {formatShortDate(to)}, y bloques de clase por semana.</p></div>
          <form className="flex flex-wrap items-end gap-2" action="/admin">
            <label className="field">Desde<input type="date" name="from" defaultValue={from} className="input" /></label>
            <label className="field">Hasta<input type="date" name="to" defaultValue={to} className="input" /></label>
            <button className="btn btn-plain">Consultar</button>
          </form>
        </div>
        {used.length === 0 ? <p className="py-6 text-sm text-gray-600">Ningún laboratorio registra uso en ese período.</p> : <table className="data-table mt-3">
          <thead><tr><th scope="col">Laboratorio</th><th scope="col" className="w-2/5">Reservas aprobadas</th><th scope="col" className="hidden sm:table-cell">Asistentes</th><th scope="col">Clases por semana</th></tr></thead>
          <tbody>{used.map((u) => <tr key={u.lab_id}>
            <th scope="row" className="!text-sm !font-medium !text-gray-900">{u.lab_name}</th>
            <td><span className="flex items-center gap-2"><span className="h-3 rounded-r bg-brand" style={{ width: `${(Number(u.approved) / max) * 80}%` }} aria-hidden="true" /><span className="tabular-nums">{u.approved}</span></span></td>
            <td className="hidden tabular-nums sm:table-cell">{u.attendees}</td><td className="tabular-nums">{u.class_blocks}</td>
          </tr>)}</tbody>
        </table>}
      </section>
      <nav aria-label="Accesos rápidos" className="flex flex-wrap gap-2 px-4 py-4">
        <Link href="/admin/schedules" className="btn btn-plain"><CalendarRange size={18} aria-hidden="true" />Editar horarios</Link>
        <Link href="/admin/laboratories" className="btn btn-plain"><FlaskConical size={18} aria-hidden="true" />Gestionar laboratorios</Link>
        {user.role === 'admin' && <Link href="/admin/users" className="btn btn-plain"><UserPlus size={18} aria-hidden="true" />Invitar usuarios</Link>}
      </nav>
    </AppShell>
  )
}
