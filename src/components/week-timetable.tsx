import { WEEKDAYS, isoWeekday, slotShort, todayLocal } from '@/lib/domain/labels'
import { byCell, careerTone, cellKey, visibleDays } from '@/lib/domain/schedule'
import type { ScheduleEntry, TimeSlot } from '@/types'

const detail = (e: ScheduleEntry) => [e.subject_code, e.group_label].filter(Boolean).join(', ')

export function WeekTable({ entries, slots }: { entries: ScheduleEntry[]; slots: TimeSlot[] }) {
  const cells = byCell(entries), days = visibleDays(entries)
  return (
    <table className="week">
      <thead><tr><th scope="col"><span className="sr-only">Hora</span></th>{days.map((d) => <th key={d} scope="col">{WEEKDAYS[d - 1]}</th>)}</tr></thead>
      <tbody>{slots.map((s) => <tr key={s.id}><th scope="row">{slotShort(s)}</th>{days.map((d) => { const e = cells.get(cellKey(d, s.id))
        return <td key={d}>{e && <div className={`week-cell week-class ${careerTone(e.career_code)}`}><b>{e.subject_name}</b>{detail(e) && <span>{detail(e)}</span>}</div>}</td> })}</tr>)}</tbody>
    </table>
  )
}
/** Phones read one day after another, starting today; wider screens get the calendar. */
export function WeekTimetable({ entries, slots }: { entries: ScheduleEntry[]; slots: TimeSlot[] }) {
  if (!entries.length) return <p className="panel p-4 text-sm text-gray-600">Este laboratorio no tiene clases fijas registradas.</p>
  const today = isoWeekday(todayLocal())
  const days = [...new Set(entries.map((e) => e.weekday))].sort((a, b) => ((a - today + 7) % 7) - ((b - today + 7) % 7))
  return <>
    <div className="panel hidden overflow-x-auto p-2 md:block" role="region" aria-label="Horario semanal" tabIndex={0}><WeekTable entries={entries} slots={slots} /></div>
    <div className="space-y-3 md:hidden">{days.map((d) => <section key={d} className="panel p-3"><h4 className="text-sm font-bold">{WEEKDAYS[d - 1]}{d === today && ' (hoy)'}</h4>
      <ul className="mt-2 space-y-1.5">{entries.filter((e) => e.weekday === d).map((e) => <li key={e.slot_id} className="flex items-stretch gap-3 text-sm"><span className="w-24 shrink-0 self-center tabular-nums text-gray-600">{slotShort(slots.find((s) => s.id === e.slot_id)!)}</span>
        <span className={`flex-1 rounded-md px-3 py-1.5 week-class ${careerTone(e.career_code)}`}><b className="!block font-semibold">{e.subject_name}</b>{detail(e) && <span>{detail(e)}</span>}</span></li>)}</ul></section>)}</div>
  </>
}
