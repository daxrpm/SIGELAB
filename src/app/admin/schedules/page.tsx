import { CalendarX2, Printer } from 'lucide-react'
import { clearScheduleAction, importScheduleAction } from '@/actions/management'
import { AppShell } from '@/components/app-shell'
import { AutoSubmitSelect } from '@/components/auto-submit-select'
import { ConfirmButton } from '@/components/confirm-button'
import { ImportButton } from '@/components/import-dialog'
import Link from '@/components/navigation-link'
import { EmptyState, SectionHeader } from '@/components/ui'
import { requireStaff } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { listCulturalBlocks } from '@/services/availability'
import { getLabSchedule, listLabs, listTimeSlots } from '@/services/labs'
import { listCareers, listSubjects } from '@/services/management'
import { ScheduleEditor } from './schedule-editor'

export default async function SchedulesPage({ searchParams }: { searchParams: Promise<{ lab?: string }> }) {
  const user = await requireStaff()
  const sp = await searchParams
  const db = await createClient()
  const [labs, slots, careers, subjects, cultural] = await Promise.all([listLabs(db), listTimeSlots(db), listCareers(db), listSubjects(db), listCulturalBlocks(db)])
  const lab = labs.find((l) => l.id === sp.lab) ?? labs[0]
  if (!lab) return <AppShell user={user} title="Horarios de clase"><EmptyState title="Primero crea un laboratorio" /></AppShell>
  const entries = await getLabSchedule(db, lab.id)
  return (
    <AppShell user={user} title="Horarios de clase">
      <SectionHeader title={lab.name} description={entries.length ? `${entries.length} bloques de clase por semana. Selecciona un espacio para agregar o cambiar una materia.` : 'Sin clases todavía. Selecciona un espacio del calendario para agregar la primera.'}>
        <ImportButton action={importScheduleAction} title="Importar horarios" columns="laboratorio,dia,hora,carrera,codigo,grupo" example={'LAB-01,lunes,07:00,SW,ISWD613,GR1SW'} templateName="plantilla-horarios.csv"
          note="Puedes incluir varios laboratorios. Las filas reemplazan la clase que ya exista en ese bloque; lo demás no cambia. Si una fila tiene un error, no se importa nada." />
        <Link href={`/horarios/${lab.code}`} className="btn btn-plain"><Printer size={18} aria-hidden="true" />Imprimir</Link>
        {entries.length > 0 && <ConfirmButton action={clearScheduleAction} values={{ id: lab.id }} label="Vaciar" title={`Vaciar el horario de ${lab.name}`} confirm="Quitar todas las clases" success="Horario vacío" icon={<CalendarX2 size={18} aria-hidden="true" />}>Se quitan las {entries.length} clases de la semana y esos bloques quedan libres para reservas. Úsalo al empezar un período nuevo.</ConfirmButton>}
      </SectionHeader>
      <form action="/admin/schedules" className="px-4 pt-3"><label className="field max-w-sm">Laboratorio<AutoSubmitSelect key={lab.id} name="lab" label="Laboratorio" defaultValue={lab.id} className="input">{labs.map((l) => <option key={l.id} value={l.id}>{l.name}{l.is_visible ? '' : ' (oculto)'}</option>)}</AutoSubmitSelect></label></form>
      <ScheduleEditor key={lab.id} labId={lab.id} slots={slots} entries={entries} careers={careers} subjects={subjects} cultural={cultural} />
    </AppShell>
  )
}
