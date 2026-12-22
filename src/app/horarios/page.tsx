import { AppShell } from '@/components/app-shell'
import Link from '@/components/navigation-link'
import { PrintButton } from '@/components/print-button'
import { EmptyState, SectionHeader } from '@/components/ui'
import { TimetableSheet } from '@/components/timetable-sheet'
import { getViewer } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { getLabSchedule, listLabs, listTimeSlots } from '@/services/labs'
import { siteOrigin } from '@/lib/site'

export default async function TimetablesPage({ searchParams }: { searchParams: Promise<{ all?: string }> }) {
  const [user, sp, db, origin] = await Promise.all([getViewer(), searchParams, createClient(), siteOrigin()])
  const [every, slots] = await Promise.all([listLabs(db), listTimeSlots(db)])
  const labs = every.filter((l) => l.is_visible)
  // Drawing every sheet is only needed to print them together.
  const sheets = sp.all === '1' ? await Promise.all(labs.map(async (lab) => ({ lab, entries: await getLabSchedule(db, lab.id) }))) : null
  return (
    <AppShell user={user} title="Horarios" back={sheets ? '/horarios' : undefined}>
      <div className="no-print"><SectionHeader title={sheets ? 'Todos los laboratorios' : 'Horarios por laboratorio'} description={sheets ? 'Una hoja por laboratorio, en A4 horizontal.' : 'Elige un laboratorio para ver sus clases de la semana.'}>
        {sheets ? <PrintButton /> : <Link href="/horarios?all=1" className="btn btn-plain" prefetch={false}>Ver todos en una página</Link>}
      </SectionHeader></div>
      {labs.length === 0 ? <EmptyState title="No hay laboratorios registrados" /> : sheets ? sheets.map((s) => <TimetableSheet key={s.lab.id} {...s} slots={slots} origin={origin} />)
        : <ul className="card-grid catalog-grid mt-3 px-4">{labs.map((l) => <li key={l.id}><Link href={`/horarios/${l.code}`} className="panel block p-4 hover:border-brand"><b className="block font-semibold">{l.name}</b><span className="text-sm text-gray-600">{l.floor}, {l.room}</span></Link></li>)}</ul>}
    </AppShell>
  )
}
