import type { ScheduleEntry } from '@/types'
export const cellKey = (weekday: number, slotId: number) => `${weekday}-${slotId}`
export const byCell = (entries: ScheduleEntry[]) => new Map(entries.map((e) => [cellKey(e.weekday, e.slot_id), e]))
/** Saturday and Sunday are drawn only when they hold classes. */
export const visibleDays = (entries: ScheduleEntry[]) => [1, 2, 3, 4, 5, 6, 7].filter((d) => d <= 5 || entries.some((e) => e.weekday === d))

const TONES = ['tone-1', 'tone-2', 'tone-3', 'tone-4', 'tone-5'] as const
const KNOWN: Record<string, (typeof TONES)[number]> = { SW: 'tone-1', CC: 'tone-2', CD: 'tone-3', SI: 'tone-4' }
/** Each career keeps one colour everywhere; new careers get a stable one from their code. */
export function careerTone(code: string | null): string {
  if (!code) return 'tone-none'
  return KNOWN[code] ?? TONES[[...code].reduce((n, c) => n + c.charCodeAt(0), 0) % TONES.length]
}
