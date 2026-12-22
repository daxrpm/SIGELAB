import Link from '@/components/navigation-link'
import { Plus } from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import { DateStrip } from '@/components/date-strip'
import { AvailabilityMatrix, Legend } from '@/components/availability-matrix'
import { EmptyState, Notice, SLOT_STYLE, SLOT_TEXT_STYLE } from '@/components/ui'
import { getViewer } from '@/lib/auth'
import { closeEnded, filterAvailable, freeSlots, groupAvailability } from '@/lib/domain/availability'
import { clampDate, formatLongDate, isStaff, SLOT_STATUS_LABEL, slotLabel, slotStarted, todayLocal } from '@/lib/domain/labels'
import { createClient } from '@/lib/supabase/server'
import { getAvailability } from '@/services/availability'
import { listLabs, listTimeSlots } from '@/services/labs'
import type { AvailabilityCell, Lab } from '@/types'

export default async function AvailabilityPage({ searchParams }: { searchParams: Promise<{ date?: string; slot?: string; only?: string; __empty?: string }> }) {
  const user = await getViewer()
  const sp = await searchParams
  const today = todayLocal()
  const date = clampDate(sp.date, today)
  const slotId = sp.slot && /^[1-7]$/.test(sp.slot) ? Number(sp.slot) : null
  const only = sp.only === '1'
  const matrix = !only && slotId === null

  const db = await createClient()
  const [labs, slots, cells] = await Promise.all([listLabs(db), listTimeSlots(db), getAvailability(db, date)])
  // QA hook for the "no labs available" mockup (screen 9); disabled in production builds
  const forced = process.env.NODE_ENV !== 'production' && sp.__empty === '1'
  const all = groupAvailability(labs, forced ? cells.map((c) => ({ ...c, status: 'reserved' as const })) : closeEnded(cells, slots, date))
  const visible = only ? filterAvailable(all, slotId) : all
  const availableCount = filterAvailable(all, slotId).length
  const q = (o: { slot?: number | null; only?: boolean; date?: string }) => {
    const p = new URLSearchParams({ date: o.date ?? date })
    const s = o.slot === undefined ? slotId : o.slot
    if (s) p.set('slot', String(s))
    if ((o.only ?? only)) p.set('only', '1')
    return `/availability?${p}`
  }
  const staff = isStaff(user?.role)
  /** One click on a cell opens the next step: reserve a free block, or review what occupies it. */
  const linkFor = (lab: Lab, slot: number, cell: AvailabilityCell | undefined) => {
    const status = cell?.status ?? 'free', params = `lab=${lab.id}&date=${date}&slot=${slot}`
    const ended = slotStarted(date, slots.find((s) => s.id === slot)!.end_time)
    if (staff && status === 'requested') return { href: `/admin/requests?lab=${lab.id}`, label: 'Revisar solicitudes' }
    if (staff && status === 'reserved' && cell?.reserved_code) return { href: `/admin/reservations?q=${cell.reserved_code}`, label: 'Ver reserva' }
    if (staff && status === 'class') return { href: `/admin/schedules?lab=${lab.id}`, label: 'Ver horario' }
    if (ended || (status !== 'free' && status !== 'requested')) return null
    if (staff) return { href: `/admin/reservations/new?${params}`, label: 'Asignar' }
    return user?.role === 'professor' ? { href: `/reservations/new?${params}`, label: 'Reservar' } : null
  }
  const slotHeading = slotId ? slotLabel(slots.find((s) => s.id === slotId)!) : 'Todo el día'

  return (
    <AppShell user={user} title="Disponibilidad">
      <div className="h-3" />
      <DateStrip selected={date} hrefFor={(d) => q({ date: d })} />
      <div className="h-3" />
      <div className="filter-strip flex gap-2 overflow-x-auto px-4">
        {[{ id: null as number | null, label: 'Todo el día' }, ...slots.map((s) => ({ id: s.id as number | null, label: slotLabel(s) }))].map((s) => (
          <Link key={s.label} href={q({ slot: s.id })} aria-current={slotId === s.id} className="chip">{s.label}</Link>
        ))}
      </div>
      <Link href={q({ only: !only })} role="switch" aria-checked={only} data-testid="only-available"
        className="mx-4 mt-4 flex items-center justify-between panel p-3">
        <span><span className="block text-sm font-semibold">Solo laboratorios disponibles</span><span className="block text-xs text-gray-500">Oculta los que no tienen bloques libres</span></span>
        <span className={`flex h-6 w-11 items-center rounded-full p-0.5 ${only ? 'justify-end bg-brand' : 'justify-start bg-gray-300'}`}><span className="h-5 w-5 rounded-full bg-white" /></span>
      </Link>

      <h2 className="mx-4 mt-4 font-semibold">{formatLongDate(date)}</h2>
      <div className="mx-4 mt-1 flex items-center justify-between text-sm"><span className="font-medium">{slotHeading}</span><span data-testid="available-count" className="text-xs text-gray-500">{availableCount} disponibles</span></div>

      {only && visible.length === 0 && (
        <div className="mx-4 mt-3"><Notice tone="warning" title="No hay laboratorios disponibles">Ningún laboratorio está libre en este horario. Prueba otro bloque.</Notice></div>
      )}
      {(staff || user?.role === 'professor') && matrix && <p className="mx-4 mt-1 text-sm text-gray-600">{staff ? 'Selecciona un bloque para asignarlo o ver qué lo ocupa.' : 'Selecciona un bloque libre para reservarlo.'}</p>}
      {matrix && all.length > 0 && <AvailabilityMatrix items={all} slots={slots} linkFor={linkFor} />}
      <Legend />
      {all.length === 0 ? <EmptyState title="No hay laboratorios registrados" /> : matrix ? null : (
        <ul className="card-grid mx-4 mt-3">
          {visible.map((item) => {
            const slotCells = slotId ? item.cells.filter((c) => c.slot_id === slotId) : item.cells
            const free = freeSlots(item, slotId)
            return (
              <li key={item.lab.id} className="panel p-3" data-testid={`avail-${item.lab.code}`}>
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0"><p className="truncate text-sm font-semibold">{item.lab.name}</p><p className="text-xs text-gray-500">{item.lab.code} · {item.lab.capacity} personas</p></div>
                  {free.length > 0 && linkFor(item.lab, free[0], item.cells.find((c) => c.slot_id === free[0])) && (
                    <Link href={linkFor(item.lab, free[0], undefined)!.href} className="btn btn-primary btn-sm">{linkFor(item.lab, free[0], undefined)!.label}</Link>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {slotCells.map((c) => {
                    const s = slots.find((x) => x.id === c.slot_id)!
                    const link = linkFor(item.lab, c.slot_id, c)
                    const body = <><span className="block font-semibold">{slotLabel(s).replace(/ /g, '')}</span><span className={`block ${SLOT_TEXT_STYLE[c.status]}`}>{SLOT_STATUS_LABEL[c.status]}</span></>
                    const props = { 'data-status': c.status, 'data-testid': `cell-${item.lab.code}-${c.slot_id}`, className: `block rounded-lg border px-2 py-1 text-center text-xs ${SLOT_STYLE[c.status]}` }
                    return link ? <Link key={c.slot_id} href={link.href} prefetch={false} title={link.label} {...props}>{body}</Link> : <span key={c.slot_id} {...props}>{body}</span>
                  })}
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {user?.role === 'professor' && (
        <div className="page-action"><Link href={`/reservations/new?date=${date}`} className="inline-flex items-center gap-1 rounded-full bg-brand px-4 py-3 text-sm font-semibold text-white shadow-lg"><Plus size={16} />Reservar</Link></div>
      )}
    </AppShell>
  )
}
