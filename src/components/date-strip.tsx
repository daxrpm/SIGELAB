import Link from '@/components/navigation-link'
import { DateJump } from '@/components/date-jump'
import { addDays, dayParts, formatLongDate, MAX_DAYS_AHEAD, stripStart, todayLocal } from '@/lib/domain/labels'

export function DateStrip({ selected, hrefFor, days = 14 }: { selected: string; hrefFor: (date: string) => string; days?: number }) {
  const today = todayLocal(), start = stripStart(selected, today)
  return (
    <div className="flex flex-col gap-2 px-4 md:flex-row md:items-center md:gap-3">
      <nav aria-label="Elegir fecha" className="flex w-full min-w-0 gap-2 overflow-x-auto py-1 md:flex-1">
        {Array.from({ length: days }, (_, i) => addDays(start, i)).map((d) => {
          const p = dayParts(d); const active = d === selected
          return (
            <Link key={d} href={hrefFor(d)} prefetch={false} aria-label={formatLongDate(d)} aria-current={active ? 'date' : undefined} data-testid={`date-${d}`}
              className={`flex w-12 shrink-0 flex-col items-center rounded-xl border py-1.5 text-center md:flex-1 ${active ? 'border-brand bg-brand text-white' : 'border-gray-300 bg-white hover:border-brand'}`}>
              <span className="text-[11px] font-medium">{p.weekday.toLowerCase()}</span><span className="text-lg font-bold leading-tight">{p.day}</span><span className="text-[11px]">{d === today ? 'hoy' : p.month}</span>
            </Link>
          )
        })}
      </nav>
      <DateJump selected={selected} min={today} max={addDays(today, MAX_DAYS_AHEAD)} template={hrefFor('DATE')} />
    </div>
  )
}
