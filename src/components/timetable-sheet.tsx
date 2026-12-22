import QRCode from 'qrcode'
import { WeekTable } from '@/components/week-timetable'
import { locationLabel } from '@/lib/domain/laboratories'
import { formatLongDate, todayLocal } from '@/lib/domain/labels'
import { labUrl } from '@/lib/domain/qr'
import { careerTone } from '@/lib/domain/schedule'
import type { Lab, ScheduleEntry, TimeSlot } from '@/types'

/** What gets printed and taped to the laboratory door. */
export async function TimetableSheet({ lab, entries, slots, origin }: { lab: Lab; entries: ScheduleEntry[]; slots: TimeSlot[]; origin: string }) {
  const svg = await QRCode.toString(labUrl(origin, lab.code), { type: 'svg', margin: 1, errorCorrectionLevel: 'M' })
  const careers = [...new Set(entries.map((e) => e.career_code).filter((c): c is string => !!c))]
  return (
    <section className="sheet panel mx-4 mt-4" aria-label={`Horario de ${lab.name}`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-4 print:flex-nowrap">
        <div><h2 className="text-2xl font-bold text-brand">{lab.name}</h2><p className="text-sm">{locationLabel(lab)}, {lab.capacity} personas</p><p className="mt-1 text-sm text-gray-600">Horario de clases al {formatLongDate(todayLocal()).toLowerCase()} de {todayLocal().slice(0, 4)}</p></div>
        <figure className="flex shrink-0 items-center gap-3 text-right"><figcaption className="max-w-40 text-xs text-gray-700">Escanea para ver equipos, horario y espacios libres. No necesitas cuenta.</figcaption>
          <img src={`data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`} alt={`Código QR de ${lab.name}`} width={104} height={104} /></figure>
      </div>
      <div className="overflow-x-auto print:overflow-visible" role="region" aria-label={`Clases de ${lab.name}`} tabIndex={0}><WeekTable entries={entries} slots={slots} /></div>
      {careers.length > 0 && <p className="mt-3 flex flex-wrap gap-4 text-xs">{careers.map((c) => <span key={c} className={`flex items-center gap-1.5 ${careerTone(c)}`}><span className="week-class h-3 w-4" aria-hidden="true" />{c}</span>)}<span>Los espacios en blanco se pueden reservar en LABFIS.</span></p>}
    </section>
  )
}
