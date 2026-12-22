import Form from 'next/form'
import { Pencil, Search, Trash2, UserPlus } from 'lucide-react'
import { deleteUserAction, saveUserAction } from '@/actions/management'
import { AppShell } from '@/components/app-shell'
import { AutoSubmitSelect } from '@/components/auto-submit-select'
import { ConfirmButton } from '@/components/confirm-button'
import { ActionForm, CheckField, SelectField, TextField } from '@/components/form'
import { DialogButton } from '@/components/modal'
import { EmptyState, SectionHeader } from '@/components/ui'
import { requireAdmin } from '@/lib/auth'
import { formatDateTime, ROLE_LABEL } from '@/lib/domain/labels'
import { createClient } from '@/lib/supabase/server'
import { listUsers } from '@/services/management'
import type { ManagedUser, Role } from '@/types'
import { AccessLinkButton, InviteForm } from './access-link'

const ROLES: Role[] = ['admin', 'lab_manager', 'professor', 'student']
function state(u: ManagedUser): [string, string] {
  if (!u.is_active) return ['Desactivada', '!bg-red-50 !text-red-800']
  return u.is_pending ? ['Invitación pendiente', '!bg-orange-50 !text-orange-800'] : ['Activa', '!bg-green-50 !text-green-800']
}
export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string; role?: string }> }) {
  const user = await requireAdmin()
  const sp = await searchParams
  const all = await listUsers(await createClient())
  const q = (sp.q ?? '').trim().toLowerCase(), role = ROLES.find((r) => r === sp.role)
  const users = all.filter((u) => (!role || u.role === role) && (!q || `${u.full_name} ${u.email}`.toLowerCase().includes(q)))
  return (
    <AppShell user={user} title="Usuarios">
      <SectionHeader title={`${all.length} cuentas`} description="Solo entra quien tú invitas. Los estudiantes consultan laboratorios y horarios sin cuenta.">
        <DialogButton label="Invitar usuario" icon={<UserPlus size={18} aria-hidden="true" />} className="btn btn-primary"><InviteForm /></DialogButton>
      </SectionHeader>
      <Form action="/admin/users" role="search" className="mt-3 grid gap-2 px-4 sm:grid-cols-[2fr_1fr]">
        <label className="field">Buscar<input type="search" name="q" defaultValue={sp.q} placeholder="Nombre o correo" className="input" /></label>
        <label className="field">Rol<AutoSubmitSelect name="role" label="Rol" defaultValue={role ?? ''} className="input"><option value="">Todos</option>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</AutoSubmitSelect></label>
      </Form>
      {users.length === 0 ? <EmptyState icon={<Search size={26} />} title="Sin resultados">Prueba con otro nombre, correo o rol.</EmptyState> : <div className="panel mx-4 mt-3 overflow-hidden"><table className="data-table data-table--stack">
        <thead><tr><th scope="col">Persona</th><th scope="col">Rol</th><th scope="col">Cuenta</th><th scope="col">Último ingreso</th><th scope="col"><span className="sr-only">Acciones</span></th></tr></thead>
        <tbody>{users.map((u) => { const [label, tone] = state(u), self = u.id === user.id
          return <tr key={u.id} data-testid={`user-${u.email}`}>
            <td><b className="font-semibold">{u.full_name}{self && ' (tú)'}</b><span className="block break-all text-gray-600">{u.email}</span></td>
            <td data-label="Rol">{ROLE_LABEL[u.role]}</td><td data-label="Cuenta"><span className={`tag ${tone}`}>{label}</span></td>
            <td data-label="Último ingreso">{u.last_sign_in_at ? formatDateTime(u.last_sign_in_at) : 'Nunca'}</td>
            <td><div className="row-actions">
              <AccessLinkButton email={u.email} pending={u.is_pending} />
              <DialogButton label={`Editar ${u.full_name}`} title="Editar usuario" iconOnly icon={<Pencil size={17} aria-hidden="true" />} className="btn btn-plain btn-icon">
                <ActionForm action={saveUserAction} values={self ? { id: u.id, role: u.role, is_active: true } : { id: u.id }} submit="Guardar cambios" success="Usuario actualizado">
                  <TextField name="full_name" label="Nombre completo" defaultValue={u.full_name} maxLength={120} autoFocus />
                  {self ? <p className="text-sm text-gray-600">Para cambiar tu propio rol pídeselo a otro administrador.</p> : <>
                    <SelectField name="role" label="Rol" defaultValue={u.role}>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</SelectField>
                    <CheckField name="is_active" label="Cuenta activa: puede ingresar y operar" defaultChecked={u.is_active} /></>}
                </ActionForm>
              </DialogButton>
              {!self && <ConfirmButton action={deleteUserAction} values={{ id: u.id }} label={`Eliminar ${u.full_name}`} title={`Eliminar a ${u.full_name}`} confirm="Eliminar cuenta" success="Cuenta eliminada" iconOnly icon={<Trash2 size={17} aria-hidden="true" />} className="btn btn-danger-plain btn-icon">Se borra la cuenta y no se puede deshacer. Si ya tiene reservas no se podrá eliminar: desactívala desde Editar.</ConfirmButton>}
            </div></td>
          </tr> })}</tbody>
      </table></div>}
    </AppShell>
  )
}
