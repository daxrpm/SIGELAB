'use client'
import { useState, useTransition, type ReactNode } from 'react'
import { toast } from '@/components/toaster'
import type { ActionResult } from '@/types'

/** One-click operation that can be reverted or that only confirms. Destructive ones use ConfirmButton. */
export function ActionButton({ action, values, success, children, className = 'btn btn-plain', disabled, label }: {
  action: (values: Record<string, unknown>) => Promise<ActionResult<unknown>>; values: Record<string, unknown>
  success: string; children: ReactNode; className?: string; disabled?: boolean; label?: string
}) {
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const run = () => start(async () => {
    try { const r = await action(values); if (r.ok) { setError(null); toast(success) } else setError(r.error) }
    catch { setError('No pudimos completar la operación. Comprueba tu conexión.') }
  })
  return <>
    <button type="button" onClick={run} disabled={disabled || pending} aria-busy={pending} aria-label={label} title={label} className={className}>{children}</button>
    {error && <p role="alert" className="w-full text-sm font-medium text-red-700">{error}</p>}
  </>
}
