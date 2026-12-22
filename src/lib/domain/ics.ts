export interface CalendarEvent { uid: string; date: string; start: string; end: string; title: string; location: string; description: string }
const text = (s: string) => s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1')
/** Ecuador has no daylight saving time: UTC-5 all year. */
const utc = (date: string, time: string) => new Date(`${date}T${time.slice(0, 5)}:00-05:00`).toISOString().replace(/[-:]|\.\d{3}/g, '')
/** RFC 5545 asks for lines of at most 75 octets. */
function fold(line: string) {
  const out: string[] = []; let current = '', size = 0
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length
    if (size + n > 74) { out.push(current); current = ' '; size = 1 }
    current += ch; size += n
  }
  return [...out, current].join('\r\n')
}
export function toIcs(e: CalendarEvent, now = new Date()): string {
  const alarm = (trigger: string) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${text(e.title)}`, `TRIGGER:${trigger}`, 'END:VALARM']
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//LABFIS//Reservas//ES', 'BEGIN:VEVENT', `UID:${e.uid}@labfis`,
    `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d{3}/g, '')}`, `DTSTART:${utc(e.date, e.start)}`, `DTEND:${utc(e.date, e.end)}`,
    `SUMMARY:${text(e.title)}`, `LOCATION:${text(e.location)}`, `DESCRIPTION:${text(e.description)}`,
    ...alarm('-P1D'), ...alarm('-PT15M'), 'END:VEVENT', 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n'
}
