'use client'
import { useState, useTransition } from 'react'
import { FileUp } from 'lucide-react'
import { attachDocumentAction } from '@/actions/requests'
import { toast } from '@/components/toaster'

export const pdfProblem = (file: File) => (file.type && file.type !== 'application/pdf' ? 'Solo se aceptan archivos PDF.' : file.size > 5 * 1024 * 1024 ? 'El PDF supera los 5 MB.' : null)

export function UploadDocument({ requestId }: { requestId: string }) {
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const upload = (file: File | undefined) => {
    if (!file) return
    const problem = pdfProblem(file)
    if (problem) return setError(problem)
    const form = new FormData(); form.set('file', file)
    start(async () => {
      try { const r = await attachDocumentAction(requestId, form); if (r.ok) { setError(null); toast('Documento enviado') } else setError(r.error) }
      catch { setError('No pudimos subir el documento. Comprueba tu conexión.') }
    })
  }
  return <div>
    <label className={`btn btn-plain cursor-pointer focus-within:ring-2 focus-within:ring-brand ${pending ? 'opacity-55' : ''}`}><FileUp size={18} aria-hidden="true" />{pending ? 'Subiendo…' : 'Adjuntar PDF'}
      <input type="file" accept="application/pdf,.pdf" disabled={pending} className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; upload(f) }} /></label>
    <span className="field-hint">PDF de hasta 5 MB. Máximo 3 por solicitud.</span>
    {error && <p role="alert" className="field-error">{error}</p>}
  </div>
}
