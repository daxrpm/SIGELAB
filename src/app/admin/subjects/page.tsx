import { BookOpen, Pencil, Plus, Trash2 } from 'lucide-react'
import { deleteCareerAction, deleteSubjectAction, importSubjectsAction, saveCareerAction, saveSubjectAction } from '@/actions/management'
import { AppShell } from '@/components/app-shell'
import { ConfirmButton } from '@/components/confirm-button'
import { ActionForm, SelectField, TextField } from '@/components/form'
import { ImportButton } from '@/components/import-dialog'
import { DialogButton } from '@/components/modal'
import Link from '@/components/navigation-link'
import { EmptyState, SectionHeader } from '@/components/ui'
import { requireStaff } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { listCareers, listSubjects } from '@/services/management'
import type { Career, Subject } from '@/types'

function CareerForm({ career }: { career?: Career }) {
  return <ActionForm action={saveCareerAction} values={career ? { id: career.id } : undefined} submit={career ? 'Guardar cambios' : 'Crear carrera'} success={career ? 'Carrera actualizada' : 'Carrera creada'}>
    <TextField name="name" label="Nombre" defaultValue={career?.name} maxLength={120} autoFocus />
    <TextField name="code" label="Siglas" defaultValue={career?.code} maxLength={12} hint="Se usan en el horario y al importar. Por ejemplo: SW." />
  </ActionForm>
}
function SubjectForm({ subject, careers, careerId }: { subject?: Subject; careers: Career[]; careerId: string }) {
  return <ActionForm action={saveSubjectAction} values={subject ? { id: subject.id } : undefined} submit={subject ? 'Guardar cambios' : 'Crear materia'} success={subject ? 'Materia actualizada' : 'Materia creada'}>
    <TextField name="name" label="Nombre" defaultValue={subject?.name} maxLength={160} autoFocus />
    <div className="grid gap-4 sm:grid-cols-2">
      <TextField name="code" label="Código" defaultValue={subject?.code} maxLength={12} hint="Como aparece en la malla." />
      <TextField name="semester" label="Semestre" type="number" inputMode="numeric" min={1} max={10} defaultValue={subject?.semester ?? ''} hint="Vacío si es optativa." />
    </div>
    <SelectField name="career_id" label="Carrera" defaultValue={subject?.career_id ?? careerId}>{careers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</SelectField>
  </ActionForm>
}

export default async function SubjectsPage({ searchParams }: { searchParams: Promise<{ career?: string }> }) {
  const user = await requireStaff()
  const sp = await searchParams
  const db = await createClient()
  const careers = await listCareers(db)
  const career = careers.find((c) => c.code === sp.career) ?? careers[0]
  const subjects = career ? await listSubjects(db, career.id) : []
  const semesters = [...new Set(subjects.map((s) => s.semester))]
  return (
    <AppShell user={user} title="Carreras y materias">
      <div className="filter-strip flex gap-2 overflow-x-auto px-4 pt-4">
        {careers.map((c) => <Link key={c.id} href={`/admin/subjects?career=${c.code}`} aria-current={c.id === career?.id ? 'page' : undefined} className="chip">{c.name}</Link>)}
        <DialogButton label="Nueva carrera" icon={<Plus size={16} aria-hidden="true" />} className="chip"><CareerForm /></DialogButton>
      </div>
      {!career ? <EmptyState icon={<BookOpen size={26} />} title="Aún no hay carreras">Crea la primera para registrar sus materias.</EmptyState> : <>
        <SectionHeader title={career.name} description={`${subjects.length} materias, siglas ${career.code}`}>
          <DialogButton label="Editar carrera" icon={<Pencil size={16} aria-hidden="true" />}><CareerForm career={career} /></DialogButton>
          {subjects.length === 0 && <ConfirmButton action={deleteCareerAction} values={{ id: career.id }} label="Eliminar carrera" title={`Eliminar ${career.name}`} confirm="Eliminar carrera" success="Carrera eliminada" redirectTo="/admin/subjects">La carrera no tiene materias, así que ningún horario cambia.</ConfirmButton>}
          <ImportButton action={importSubjectsAction} title="Importar materias" columns="carrera,codigo,materia,semestre" example="SW,ISWD613,Aplicaciones Web,6" templateName="plantilla-materias.csv" note="Si el código ya existe en esa carrera, se actualizan su nombre y semestre. Si una fila tiene un error, no se importa nada." />
          <DialogButton label="Nueva materia" icon={<Plus size={18} aria-hidden="true" />} className="btn btn-primary"><SubjectForm careers={careers} careerId={career.id} /></DialogButton>
        </SectionHeader>
        {subjects.length === 0 ? <EmptyState icon={<BookOpen size={26} />} title="Sin materias">Agrégalas una por una o importa la malla en CSV.</EmptyState> : <div className="mt-3 grid items-start gap-4 px-4 lg:grid-cols-2">
          {semesters.map((semester) => <section key={semester ?? 0} className="panel overflow-hidden">
            <h3 className="px-4 pt-3 text-sm font-bold">{semester ? `Semestre ${semester}` : 'Sin semestre asignado'}</h3>
            <ul className="mt-1 divide-y divide-gray-100">{subjects.filter((s) => s.semester === semester).map((s) => <li key={s.id} className="flex items-center gap-2 py-0.5 pl-4 pr-1 text-sm">
              <span className="w-20 shrink-0 tabular-nums text-gray-600">{s.code}</span><span className="min-w-0 flex-1">{s.name}</span>
              <DialogButton label={`Editar ${s.name}`} title="Editar materia" iconOnly icon={<Pencil size={16} aria-hidden="true" />} className="btn btn-icon"><SubjectForm subject={s} careers={careers} careerId={career.id} /></DialogButton>
              <ConfirmButton action={deleteSubjectAction} values={{ id: s.id }} label={`Eliminar ${s.name}`} title={`Eliminar ${s.name}`} confirm="Eliminar materia" success="Materia eliminada" iconOnly icon={<Trash2 size={16} aria-hidden="true" />} className="btn btn-icon text-red-700">Si la materia está en algún horario, quítala primero de ese horario.</ConfirmButton>
            </li>)}</ul>
          </section>)}
        </div>}
      </>}
    </AppShell>
  )
}
