import { Download, FileText } from 'lucide-react'
import type { ReactNode } from 'react'
import { formatDateTime, formatSize, STATUS_LABEL } from '@/lib/domain/labels'
import type { RequestDocument, StatusHistoryEntry } from '@/types'

export function Details({ rows }: { rows: [string, ReactNode][] }) {
  return <dl className="panel detail-properties mx-4 mt-2 px-4">{rows.map(([k, v]) => <div key={k} className="border-b border-gray-100 py-3 last:border-0"><dt className="text-sm text-gray-600">{k}</dt><dd className="break-words text-sm font-medium">{v}</dd></div>)}</dl>
}
export function Documents({ items }: { items: RequestDocument[] }) {
  return <ul className="panel mx-4 mt-2 divide-y divide-gray-200" data-testid="documents">{items.map((d) => <li key={d.id}>
    <a href={`/documentos/${d.id}`} className="flex min-h-12 items-center gap-3 px-4 py-2 text-sm hover:bg-gray-50"><FileText size={18} className="shrink-0 text-gray-500" aria-hidden="true" /><span className="min-w-0 flex-1 truncate font-medium">{d.file_name}</span><span className="text-gray-600">{formatSize(d.size_bytes)}</span><Download size={16} aria-hidden="true" /><span className="sr-only">Descargar</span></a>
  </li>)}</ul>
}
/** The history repeats the same status when something else happened (document, edit): then the note is the title. */
export function History({ items }: { items: StatusHistoryEntry[] }) {
  return <ol className="mx-4 mt-2 border-l-2 border-gray-200 pl-4" data-testid="history">{items.map((h) => {
    const changed = h.from_status !== h.to_status
    return <li key={h.id} className="pb-3 text-sm">
      <span className="font-medium">{changed ? STATUS_LABEL[h.to_status] : h.reason}</span><span className="block text-xs text-gray-600">{formatDateTime(h.changed_at)}</span>
      {changed && h.reason && <p className="text-gray-700">{h.reason}</p>}
    </li> })}</ol>
}
