'use client'
import { createContext, useContext, useEffect, useId, useRef, useState, useTransition, type ComponentProps, type FormEvent, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { useCloseModal } from '@/components/modal'
import { toast } from '@/components/toaster'
import type { ActionResult } from '@/types'

type Values = Record<string, unknown>
const FormContext = createContext<{ errors: Record<string, string>; clear: (name: string) => void }>({ errors: {}, clear: () => {} })

function readForm(form: HTMLFormElement): Values {
  const out: Values = {}
  for (const [key, value] of new FormData(form)) {
    if (typeof value !== 'string') continue
    out[key] = key in out ? ([] as unknown[]).concat(out[key], value) : value
  }
  return out
}

/** Sends its fields to a Server Action: pending state, field errors, confirmation and closing the dialog. */
export function ActionForm<T>({ action, children, submit, success, values, danger, redirectTo, onSuccess, className = 'space-y-4' }: {
  action: (values: Values) => Promise<ActionResult<T>>
  children?: ReactNode; submit: string; success?: string; values?: Values; danger?: boolean
  /** Static path, or a prefix ending in "/" that receives the new record's id. */
  redirectTo?: string; onSuccess?: (data: T | undefined) => void; className?: string
}) {
  const form = useRef<HTMLFormElement>(null)
  const close = useCloseModal()
  const router = useRouter()
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  useEffect(() => { if (Object.keys(errors).length) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus() }, [errors])

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const payload = { ...readForm(event.currentTarget), ...values }
    start(async () => {
      try {
        const result = await action(payload)
        if (!result.ok) { setError(result.error); setErrors(result.fieldErrors ?? {}); return }
        setError(null); setErrors({})
        const data = result.data as (T & { warning?: string; id?: string }) | undefined
        if (success) toast(success)
        if (data?.warning) toast(data.warning, 'warning')
        if (onSuccess) onSuccess(result.data)
        else close?.()
        if (redirectTo) router.push(redirectTo.endsWith('/') ? `${redirectTo}${data?.id ?? ''}` : redirectTo)
      } catch { setError('No pudimos completar la operación. Comprueba tu conexión e inténtalo de nuevo.') }
    })
  }
  const clear = (name: string) => setErrors((e) => { if (!e[name]) return e; const { [name]: _, ...rest } = e; return rest })
  return (
    <FormContext value={{ errors, clear }}>
      <form ref={form} onSubmit={onSubmit} noValidate className={className}>
        {children}
        {error && <p role="alert" className="whitespace-pre-line rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2 pt-1">
          {close && <button type="button" onClick={close} className="btn btn-plain">Volver</button>}
          <button type="submit" disabled={pending} aria-busy={pending} className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}>{pending ? 'Guardando…' : submit}</button>
        </div>
      </form>
    </FormContext>
  )
}

function useField(name: string, hint?: ReactNode) {
  const { errors, clear } = useContext(FormContext)
  const id = useId(), error = errors[name]
  return {
    id, error,
    control: { id, name, 'aria-invalid': error ? true : undefined, 'aria-describedby': error || hint ? `${id}-help` : undefined, onInput: () => clear(name) },
    help: error ? <span id={`${id}-help`} className="field-error">{error}</span> : hint ? <span id={`${id}-help`} className="field-hint">{hint}</span> : null,
  }
}
interface Common { name: string; label: string; hint?: ReactNode; className?: string }

export function TextField({ name, label, hint, className = '', ...props }: Common & Omit<ComponentProps<'input'>, 'name' | 'id'>) {
  const f = useField(name, hint)
  return <div className={className}><label className="field" htmlFor={f.id}>{label}</label><input {...props} {...f.control} className="input" />{f.help}</div>
}
export function TextArea({ name, label, hint, className = '', ...props }: Common & Omit<ComponentProps<'textarea'>, 'name' | 'id'>) {
  const f = useField(name, hint)
  return <div className={className}><label className="field" htmlFor={f.id}>{label}</label><textarea rows={3} {...props} {...f.control} className="input" />{f.help}</div>
}
export function SelectField({ name, label, hint, className = '', children, ...props }: Common & Omit<ComponentProps<'select'>, 'name' | 'id'>) {
  const f = useField(name, hint)
  return <div className={className}><label className="field" htmlFor={f.id}>{label}</label><select {...props} {...f.control} className="input">{children}</select>{f.help}</div>
}
export function CheckField({ name, label, defaultChecked }: { name: string; label: ReactNode; defaultChecked?: boolean }) {
  return <label className="check"><input type="checkbox" name={name} defaultChecked={defaultChecked} />{label}</label>
}
export function CheckGroup({ name, legend, options, selected = [], columns = 'sm:grid-cols-2' }: {
  name: string; legend: string; options: { value: string; label: string; note?: string; disabled?: boolean }[]; selected?: string[]; columns?: string
}) {
  const f = useField(name)
  const [checked, setChecked] = useState(new Set(selected))
  const usable = options.filter((o) => !o.disabled)
  const every = usable.every((o) => checked.has(o.value))
  const change = (next: Set<string>) => { setChecked(next); f.control.onInput() }
  return (
    <fieldset aria-describedby={f.error ? `${f.id}-help` : undefined}>
      <legend className="field float-left">{legend}</legend>
      {usable.length > 2 && <button type="button" className="float-right min-h-6 text-xs font-semibold text-brand underline" onClick={() => change(new Set(every ? [] : usable.map((o) => o.value)))}>{every ? 'Quitar todos' : 'Marcar todos'}</button>}
      <div className={`clear-both grid gap-x-4 ${columns}`}>
        {options.map((o, i) => <label key={o.value} className={`check ${o.disabled ? 'opacity-50' : ''}`}>
          <input type="checkbox" name={name} value={o.value} disabled={o.disabled} aria-invalid={f.error && i === 0 ? true : undefined} checked={checked.has(o.value)}
            onChange={(e) => { const next = new Set(checked); if (e.target.checked) next.add(o.value); else next.delete(o.value); change(next) }} />
          <span>{o.label}{o.note && <span className="block text-xs text-gray-500">{o.note}</span>}</span>
        </label>)}
      </div>
      {f.error && f.help}
    </fieldset>
  )
}
