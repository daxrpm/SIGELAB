'use client'
import { useId, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
export function PasswordInput({ name, label, hint, autoComplete }: { name: string; label: string; hint?: string; autoComplete: 'current-password' | 'new-password' }) {
  const [shown, setShown] = useState(false)
  const id = useId()
  return <div><label className="field" htmlFor={id}>{label}</label>
    <div className="relative"><input id={id} name={name} type={shown ? 'text' : 'password'} required maxLength={200} autoComplete={autoComplete} aria-describedby={hint ? `${id}-hint` : undefined} className="input !pr-12" />
      <button type="button" onClick={() => setShown((v) => !v)} aria-label={shown ? 'Ocultar lo escrito' : 'Mostrar lo escrito'} aria-pressed={shown} className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center text-gray-600">{shown ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}</button></div>
    {hint && <span id={`${id}-hint`} className="field-hint">{hint}</span>}</div>
}
