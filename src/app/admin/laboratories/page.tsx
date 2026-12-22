import Link from '@/components/navigation-link'
import { CalendarRange, Eye, EyeOff, Pencil, Plus, Printer } from 'lucide-react'
import { setLabVisibilityAction } from '@/actions/management'
import { ActionButton } from '@/components/action-button'
import { AppShell } from '@/components/app-shell'
import { EmptyState, SectionHeader } from '@/components/ui'
import { requireStaff } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { listManagedLabs } from '@/services/labs'

export default async function ManageLabs() {
  const user = await requireStaff()
  const labs = await listManagedLabs(await createClient())
  const visible = labs.filter((l) => l.is_visible).length
  return (
    <AppShell user={user} title="Laboratorios">
      <SectionHeader title={`${labs.length} laboratorios`} description={`${visible} visibles para docentes y estudiantes, ${labs.length - visible} ocultos.`}>
        <Link href="/admin/laboratories/new" className="btn btn-primary"><Plus size={18} aria-hidden="true" />Nuevo laboratorio</Link>
      </SectionHeader>
      {labs.length === 0 ? <EmptyState title="Aún no hay laboratorios">Crea el primero para publicar su horario y recibir reservas.</EmptyState> : <div className="panel mx-4 mt-3 overflow-hidden">
        <table className="data-table data-table--stack">
          <thead><tr><th scope="col">Laboratorio</th><th scope="col">Ubicación</th><th scope="col">Capacidad</th><th scope="col">Equipos</th><th scope="col">Visibilidad</th><th scope="col"><span className="sr-only">Acciones</span></th></tr></thead>
          <tbody>{labs.map((l) => <tr key={l.id} data-testid={`lab-${l.code}`}>
            <td><Link href={`/admin/laboratories/${l.id}`} className="font-semibold text-brand underline-offset-2 hover:underline">{l.name}</Link><span className="block text-xs text-gray-600">{l.code}</span>{l.notes && <span className="block max-w-xs text-xs text-orange-800">{l.notes}</span>}</td>
            <td data-label="Ubicación">{l.floor === l.room ? l.floor : `${l.floor}, ${l.room}`}</td>
            <td data-label="Capacidad" className="tabular-nums">{l.capacity}</td>
            <td data-label="Equipos">{l.computers_count ?? 'Sin registrar'}</td>
            <td data-label="Visibilidad"><span className={`tag ${l.is_visible ? '!bg-green-50 !text-green-800' : ''}`}>{l.is_visible ? 'Visible' : 'Oculto'}</span></td>
            <td><div className="row-actions">
              <ActionButton action={setLabVisibilityAction} values={{ id: l.id, visible: !l.is_visible }} success={l.is_visible ? `${l.name} ya no es visible` : `${l.name} ahora es visible`} className="btn btn-plain btn-icon" label={l.is_visible ? `Ocultar ${l.name}` : `Mostrar ${l.name}`}>{l.is_visible ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}</ActionButton>
              <Link href={`/admin/schedules?lab=${l.id}`} className="btn btn-plain btn-icon" aria-label={`Horario de ${l.name}`} title="Horario"><CalendarRange size={17} aria-hidden="true" /></Link>
              <Link href={`/horarios/${l.code}`} className="btn btn-plain btn-icon" aria-label={`Imprimir horario y QR de ${l.name}`} title="Imprimir horario y QR"><Printer size={17} aria-hidden="true" /></Link>
              <Link href={`/admin/laboratories/${l.id}`} className="btn btn-plain btn-icon" aria-label={`Editar ${l.name}`} title="Editar"><Pencil size={17} aria-hidden="true" /></Link>
            </div></td>
          </tr>)}</tbody>
        </table>
      </div>}
    </AppShell>
  )
}
