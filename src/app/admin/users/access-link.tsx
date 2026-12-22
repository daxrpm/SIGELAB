'use client'
import { useState } from 'react'
import { Copy, KeyRound, Mail } from 'lucide-react'
import { inviteUserAction, recoveryLinkAction } from '@/actions/management'
import { ActionForm, SelectField, TextField } from '@/components/form'
import { DialogButton, useCloseModal } from '@/components/modal'
import { toast } from '@/components/toaster'

type Access = { link: string; email: string }

/** The link opens the account, so it is shown once and sent from the administrator's own mail. */
function LinkResult({ link, email, invite }: Access & { invite: boolean }) {
  const close = useCloseModal()
  const subject = invite ? 'Tu acceso a LABFIS' : 'Cambia tu contraseña de LABFIS'
  const body = `Hola:\n\n${invite ? 'Te invitamos a usar LABFIS, el sistema de reservas de laboratorios de la FIS. Activa tu cuenta' : 'Crea una contraseña nueva para LABFIS'} con este enlace personal, que funciona una sola vez:\n\n${link}\n\nNo lo compartas.\n`
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); toast('Enlace copiado') } catch { toast('No se pudo copiar. Selecciona el enlace y cópialo.', 'warning') }
  }
  return <div className="space-y-4 text-sm">
    <p>Enlace listo para <b>{email}</b>. Funciona una sola vez y caduca pronto. Quien lo tenga puede entrar a la cuenta: envíalo solo a esa persona.</p>
    <label className="field">Enlace de acceso<input readOnly value={link} className="input" onFocus={(e) => e.currentTarget.select()} data-testid="access-link" /></label>
    <div className="flex flex-wrap justify-end gap-2">
      <button type="button" onClick={close ?? undefined} className="btn btn-plain">Listo</button>
      <a href={`mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`} className="btn btn-plain"><Mail size={16} aria-hidden="true" />Enviar por correo</a>
      <button type="button" onClick={copy} className="btn btn-primary"><Copy size={16} aria-hidden="true" />Copiar enlace</button>
    </div>
  </div>
}
export function InviteForm() {
  const [access, setAccess] = useState<Access | null>(null)
  if (access) return <LinkResult {...access} invite />
  return <ActionForm action={inviteUserAction} submit="Crear invitación" onSuccess={(data) => data && setAccess(data)}>
    <TextField name="fullName" label="Nombre completo" maxLength={120} autoComplete="off" autoFocus />
    <TextField name="email" label="Correo" type="email" maxLength={200} autoComplete="off" placeholder="nombre.apellido@epn.edu.ec" />
    <SelectField name="role" label="Rol" defaultValue="professor" hint="El gestor administra laboratorios, horarios y reservas. El administrador, además, usuarios y auditoría.">
      <option value="professor">Docente</option><option value="lab_manager">Gestor de laboratorios</option><option value="admin">Administrador del sistema</option>
    </SelectField>
  </ActionForm>
}
function RecoveryForm({ email, pending }: { email: string; pending: boolean }) {
  const [access, setAccess] = useState<Access | null>(null)
  if (access) return <LinkResult {...access} invite={pending} />
  return <ActionForm action={recoveryLinkAction} values={{ email }} submit="Generar enlace" onSuccess={(data) => data && setAccess(data)}>
    <p className="text-sm">{pending ? 'Genera un enlace nuevo si la invitación caducó o se perdió.' : `Con el enlace, ${email} podrá crear una contraseña nueva.`} El enlace anterior deja de funcionar.</p>
  </ActionForm>
}
export function AccessLinkButton({ email, pending }: { email: string; pending: boolean }) {
  return <DialogButton label={`Enlace de acceso para ${email}`} title={pending ? 'Reenviar invitación' : 'Restablecer contraseña'} iconOnly icon={<KeyRound size={17} aria-hidden="true" />} className="btn btn-plain btn-icon"><RecoveryForm email={email} pending={pending} /></DialogButton>
}
