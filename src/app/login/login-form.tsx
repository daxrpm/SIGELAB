'use client'
import { useActionState } from 'react'
import { signInAction } from '@/actions/auth'
import { PasswordInput } from '@/components/password-input'

export function LoginForm() {
  const [state, action, pending] = useActionState(signInAction, undefined)
  return (
    <form action={action} className="space-y-4">
      <div><label className="field" htmlFor="email">Correo institucional</label>
        <input id="email" name="email" type="email" required maxLength={200} autoComplete="username" className="input" placeholder="nombre.apellido@epn.edu.ec" /></div>
      <PasswordInput name="password" label="Contraseña" autoComplete="current-password" />
      {state?.error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm font-medium text-red-800">{state.error}</p>}
      <button type="submit" disabled={pending} aria-busy={pending} className="btn btn-primary w-full">{pending ? 'Ingresando…' : 'Ingresar'}</button>
      <p className="text-sm text-gray-600">¿Olvidaste tu contraseña o necesitas una cuenta? Pide un enlace de acceso a la administración de LABFIS.</p>
    </form>
  )
}
