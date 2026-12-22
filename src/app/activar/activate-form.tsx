'use client'
import { useActionState, useEffect, useState } from 'react'
import Link from 'next/link'
import { activateAction } from '@/actions/auth'
import { PasswordInput } from '@/components/password-input'

/** The token arrives in the URL fragment, which browsers do not send to servers. */
export function ActivateForm() {
  const [state, action, pending] = useActionState(activateAction, undefined)
  const [link, setLink] = useState<{ token: string; type: string } | null>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const p = new URLSearchParams(window.location.hash.slice(1))
    const token = p.get('token'), type = p.get('type')
    if (token && (type === 'invite' || type === 'recovery')) {
      setLink({ token, type })
      window.history.replaceState(null, '', window.location.pathname) // do not leave it in the history
    }
    setReady(true)
  }, [])
  if (!ready) return <p className="mt-6 text-sm text-gray-600" role="status">Leyendo el enlace…</p>
  if (!link) return <><h1 className="mt-1 text-2xl font-bold">El enlace está incompleto</h1><p className="mt-2 text-gray-700">Ábrelo de nuevo desde el mensaje que recibiste o pide otro a la administración de LABFIS.</p><Link href="/login" className="btn btn-primary mt-4">Ir a ingresar</Link></>
  const invite = link.type === 'invite'
  return <>
    <h1 className="mt-1 text-2xl font-bold">{invite ? 'Activa tu cuenta' : 'Crea una contraseña nueva'}</h1>
    <form action={action} className="mt-5 space-y-4">
      <input type="hidden" name="token" value={link.token} /><input type="hidden" name="type" value={link.type} />
      <PasswordInput name="password" label="Contraseña nueva" hint="Al menos 12 caracteres. Una frase corta funciona bien." autoComplete="new-password" />
      <PasswordInput name="confirmation" label="Repite la contraseña" autoComplete="new-password" />
      {invite && <label className="check !items-start"><input type="checkbox" name="privacy" className="mt-0.5" /><span>Leí y acepto el <Link href="/privacidad" target="_blank" className="font-semibold text-brand underline">aviso de privacidad</Link></span></label>}
      {state?.error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm font-medium text-red-800">{state.error}</p>}
      <button disabled={pending} className="btn btn-primary w-full">{pending ? 'Guardando…' : invite ? 'Activar cuenta' : 'Guardar contraseña'}</button>
    </form>
  </>
}
