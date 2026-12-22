'use client'
import { useActionState } from 'react'
import { changePasswordAction } from '@/actions/auth'
import { PasswordInput } from '@/components/password-input'
export function PasswordForm() {
  const [state, action, pending] = useActionState(changePasswordAction, undefined)
  return <form action={action} className="max-w-sm space-y-4">
    <PasswordInput name="current" label="Contraseña actual" autoComplete="current-password" />
    <PasswordInput name="password" label="Contraseña nueva" hint="Al menos 12 caracteres." autoComplete="new-password" />
    <PasswordInput name="confirmation" label="Repite la contraseña nueva" autoComplete="new-password" />
    {state?.error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm font-medium text-red-800">{state.error}</p>}
    {state?.ok && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm font-medium text-green-800">Contraseña cambiada. Cerramos tus otras sesiones.</p>}
    <button disabled={pending} className="btn btn-primary">{pending ? 'Guardando…' : 'Cambiar contraseña'}</button>
  </form>
}
