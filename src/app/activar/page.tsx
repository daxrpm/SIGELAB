import type { Metadata } from 'next'
import { ActivateForm } from './activate-form'
export const metadata: Metadata = { title: 'Activar cuenta · LABFIS', robots: { index: false } }
export default function ActivatePage() {
  return <main className="mx-auto w-full max-w-md px-5 py-12"><p className="font-bold text-brand">LABFIS</p><ActivateForm /></main>
}
