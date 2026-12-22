import { notFound } from 'next/navigation'
import { CalendarRange, Printer, Trash2 } from 'lucide-react'
import { deleteLabAction } from '@/actions/management'
import { AppShell } from '@/components/app-shell'
import { ConfirmButton } from '@/components/confirm-button'
import Link from '@/components/navigation-link'
import { requireStaff } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { listManagedLabs } from '@/services/labs'
import { LabForm } from '../lab-form'

export default async function EditLab({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireStaff()
  const { id } = await params
  const lab = (await listManagedLabs(await createClient())).find((l) => l.id === id)
  if (!lab) notFound()
  return <AppShell user={user} title={lab.name} back="/admin/laboratories" contentWidth="narrow">
    <div className="flex flex-wrap gap-2 px-4 pt-4">
      <Link href={`/admin/schedules?lab=${lab.id}`} className="btn btn-plain"><CalendarRange size={18} aria-hidden="true" />Editar horario</Link>
      <Link href={`/horarios/${lab.code}`} className="btn btn-plain"><Printer size={18} aria-hidden="true" />Imprimir horario y QR</Link>
      {user.role === 'admin' && <ConfirmButton action={deleteLabAction} values={{ id: lab.id }} label="Eliminar" title={`Eliminar ${lab.name}`} confirm="Eliminar laboratorio" success="Laboratorio eliminado" icon={<Trash2 size={16} aria-hidden="true" />} redirectTo="/admin/laboratories">
        Se borran también su horario de clases y sus bloqueos. Si tiene reservas registradas no se podrá eliminar: en ese caso, ocúltalo.
      </ConfirmButton>}
    </div>
    <div className="panel m-4 p-4"><LabForm lab={lab} /></div>
  </AppShell>
}
