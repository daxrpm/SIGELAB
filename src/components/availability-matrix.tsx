import { BookOpen, Check, Clock, Lock, Minus } from 'lucide-react'
import Link from '@/components/navigation-link'
import type { LabAvailability } from '@/lib/domain/availability'
import type { AvailabilityCell, Lab, SlotStatus, TimeSlot } from '@/types'
import { SLOT_STATUS_LABEL, slotShort } from '@/lib/domain/labels'

const CELL: Record<SlotStatus, { cls: string; icon: React.ReactNode }> = {
  free: { cls: 'bg-green-50 text-green-800 border-green-300', icon: <Check size={14} aria-hidden="true" /> },
  requested: { cls: 'bg-orange-50 text-orange-800 border-orange-300', icon: <Clock size={14} aria-hidden="true" /> },
  reserved: { cls: 'bg-blue-50 text-blue-800 border-blue-300', icon: <Lock size={14} aria-hidden="true" /> },
  class: { cls: 'bg-gray-100 text-gray-600 border-gray-300', icon: <BookOpen size={14} aria-hidden="true" /> },
  unavailable: { cls: 'bg-gray-100 text-gray-500 border-gray-300 border-dashed', icon: <Minus size={14} aria-hidden="true" /> },
}
export function Legend() {
  return (
    <ul className="mx-4 mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-700" aria-label="Leyenda de estados" data-testid="legend">
      {(Object.keys(CELL) as SlotStatus[]).map((s) => (
        <li key={s} className="flex items-center gap-1.5"><span className={`flex h-5 w-5 items-center justify-center rounded border ${CELL[s].cls}`}>{CELL[s].icon}</span>{SLOT_STATUS_LABEL[s]}</li>
      ))}
    </ul>
  )
}
/** Lab × time-block grid. `linkFor` turns a cell into the next step for that person (reserve, review…). */
export function AvailabilityMatrix({ items, slots, linkFor }: {
  items: LabAvailability[]; slots: TimeSlot[]; linkFor: (lab: Lab, slot: number, cell: AvailabilityCell | undefined) => { href: string; label: string } | null
}) {
  return (
    <div className="availability-scroll panel relative mx-4 mt-3 overflow-x-auto p-2" role="region" aria-label="Disponibilidad por laboratorio y horario" tabIndex={0}>
      <table className="availability-table w-full border-separate border-spacing-1 text-center">
        <caption className="sr-only">Disponibilidad de laboratorios por bloque horario</caption>
        <thead>
          <tr><th scope="col" className="w-24"><span className="sr-only">Laboratorio</span></th>{slots.map((s) => <th scope="col" key={s.id} className="text-[11px] font-medium text-gray-600"><span className="md:hidden">{s.start_time.slice(0, 2)}h</span><span className="hidden md:inline">{slotShort(s)}</span></th>)}</tr>
        </thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.lab.id} data-testid={`avail-${i.lab.code}`}>
              <th scope="row" className="pr-1 text-left text-xs font-semibold leading-tight"><Link href={`/laboratories/${i.lab.id}`} className="underline-offset-2 hover:underline">{i.lab.name.replace(/^(Lab\.|Laboratorio) /, '')}</Link>{!i.lab.is_visible && <span className="block font-normal text-gray-600">Oculto</span>}</th>
              {slots.map((s) => {
                const cell = i.cells.find((x) => x.slot_id === s.id)
                const status: SlotStatus = cell?.status ?? 'free', link = linkFor(i.lab, s.id, cell)
                const box = `mx-auto flex h-9 w-9 items-center justify-center rounded-md border ${CELL[status].cls}`
                const text = <span className="sr-only">{SLOT_STATUS_LABEL[status]}</span>
                return <td key={s.id}>{link
                  ? <Link href={link.href} prefetch={false} title={link.label} aria-label={`${link.label}: ${i.lab.name}, ${slotShort(s)}, ${SLOT_STATUS_LABEL[status].toLowerCase()}`} data-status={status} data-testid={`cell-${i.lab.code}-${s.id}`} className={`${box} hover:ring-2 hover:ring-brand`}>{CELL[status].icon}</Link>
                  : <span title={SLOT_STATUS_LABEL[status]} data-status={status} data-testid={`cell-${i.lab.code}-${s.id}`} className={box}>{CELL[status].icon}{text}</span>}</td>
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
