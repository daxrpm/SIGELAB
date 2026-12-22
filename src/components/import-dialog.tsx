'use client'
import { useRef, useState } from 'react'
import { FileUp } from 'lucide-react'
import { ActionForm, TextArea } from '@/components/form'
import { DialogButton, useCloseModal } from '@/components/modal'
import { toast } from '@/components/toaster'
import type { ActionResult } from '@/types'

type ImportAction = (values: Record<string, unknown>) => Promise<ActionResult<{ count?: number; warning?: string }>>
interface Props { action: ImportAction; title: string; columns: string; example: string; note: string; templateName: string }

function ImportForm({ action, columns, example, note, templateName }: Props) {
  const close = useCloseModal()
  const text = useRef<HTMLTextAreaElement | null>(null)
  const [fileName, setFileName] = useState('')
  const holder = useRef<HTMLDivElement>(null)
  async function load(file: File | undefined) {
    if (!file) return
    const buffer = await file.arrayBuffer()
    // Excel in Spanish saves CSV as Windows-1252: fall back when the bytes are not valid UTF-8.
    let content: string
    try { content = new TextDecoder('utf-8', { fatal: true }).decode(buffer) } catch { content = new TextDecoder('windows-1252').decode(buffer) }
    text.current ??= holder.current?.querySelector('textarea') ?? null
    if (text.current) text.current.value = content
    setFileName(file.name)
  }
  const template = `data:text/csv;charset=utf-8,${encodeURIComponent(`\uFEFF${columns}\n${example}\n`)}`
  return (
    <ActionForm action={action} submit="Importar" onSuccess={(data) => { toast(`${data?.count ?? 0} filas importadas`); close?.() }}>
      <p className="text-sm text-gray-700">{note}</p>
      <div className="overflow-x-auto rounded-lg bg-gray-50 p-3 text-xs"><code className="whitespace-pre">{columns}{'\n'}{example}</code></div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="btn btn-plain cursor-pointer focus-within:ring-2 focus-within:ring-brand"><FileUp size={18} aria-hidden="true" />Elegir archivo CSV<input type="file" accept=".csv,.txt,text/csv" className="sr-only" onChange={(e) => void load(e.target.files?.[0])} /></label>
        <a href={template} download={templateName} className="min-h-9 py-2 text-sm font-semibold text-brand underline">Descargar plantilla</a>
        {fileName && <span className="text-sm text-gray-600" role="status">{fileName}</span>}
      </div>
      <div ref={holder}><TextArea name="text" label="O pega las filas desde Excel" rows={6} spellCheck={false} /></div>
    </ActionForm>
  )
}
export function ImportButton(props: Props) {
  return <DialogButton label="Importar" title={props.title} icon={<FileUp size={18} aria-hidden="true" />} wide><ImportForm {...props} /></DialogButton>
}
