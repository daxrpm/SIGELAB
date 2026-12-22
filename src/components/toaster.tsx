'use client'
import { useSyncExternalStore } from 'react'
import { AlertTriangle, CheckCircle2 } from 'lucide-react'

type Toast = { id: number; text: string; tone: 'ok' | 'warning' }
const EMPTY: Toast[] = []
let toasts = EMPTY, next = 0
const listeners = new Set<() => void>()
const set = (value: Toast[]) => { toasts = value; listeners.forEach((l) => l()) }

/** Confirms a finished action. Errors stay next to the form that caused them. */
export function toast(text: string, tone: Toast['tone'] = 'ok') {
  const id = ++next
  set([...toasts.slice(-2), { id, text, tone }])
  setTimeout(() => set(toasts.filter((t) => t.id !== id)), tone === 'ok' ? 4500 : 12_000)
}
export function Toaster() {
  const items = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => toasts, () => EMPTY)
  return <div className="toaster" role="status" aria-live="polite">
    {items.map((t) => <p key={t.id} className="toast">{t.tone === 'ok' ? <CheckCircle2 size={18} className="mt-px shrink-0 text-green-300" aria-hidden="true" /> : <AlertTriangle size={18} className="mt-px shrink-0 text-amber-300" aria-hidden="true" />}<span>{t.text}</span></p>)}
  </div>
}
