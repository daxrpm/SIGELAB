import { ScrollText } from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import Link from '@/components/navigation-link'
import { EmptyState, readPage, SectionHeader } from '@/components/ui'
import { requireAdmin } from '@/lib/auth'
import { auditChanges, auditSentence, ENTITY_LABEL } from '@/lib/domain/audit'
import { formatDateTime } from '@/lib/domain/labels'
import { createClient } from '@/lib/supabase/server'
import { AUDIT_PAGE, listAudit } from '@/services/management'

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ entity?: string; page?: string }> }) {
  const user = await requireAdmin()
  const sp = await searchParams
  const entity = sp.entity && Object.hasOwn(ENTITY_LABEL, sp.entity) ? sp.entity : undefined, page = readPage(sp.page)
  const rows = await listAudit(await createClient(), page, entity)
  const href = (e: string | undefined, p = 1) => `/admin/audit?${new URLSearchParams({ ...(e ? { entity: e } : {}), ...(p > 1 ? { page: String(p) } : {}) })}`
  return (
    <AppShell user={user} title="Auditoría">
      <SectionHeader title="Quién cambió qué" description="Registro automático de la base de datos. Nadie puede editarlo desde la aplicación." />
      <div className="filter-strip mt-3 flex gap-2 overflow-x-auto px-4 pb-1"><Link href={href(undefined)} aria-current={!entity} className="chip">Todo</Link>{Object.entries(ENTITY_LABEL).map(([k, label]) => <Link key={k} href={href(k)} aria-current={entity === k} className="chip">{label}</Link>)}</div>
      {rows.length === 0 ? <EmptyState icon={<ScrollText size={26} />} title="Sin movimientos">Los cambios aparecerán aquí en cuanto ocurran.</EmptyState> : <ul className="panel mx-4 mt-3 divide-y divide-gray-200">{rows.slice(0, AUDIT_PAGE).map((e) => { const changes = e.action === 'update' ? auditChanges(e.changes) : []
        return <li key={e.id} className="flex flex-col gap-x-4 px-4 py-2.5 text-sm sm:flex-row"><time className="w-32 shrink-0 tabular-nums text-gray-600" dateTime={e.at}>{formatDateTime(e.at)}</time>
          <p className="min-w-0 break-words"><b className="font-semibold">{e.actor_name ?? 'Sistema'}</b> {auditSentence(e)}{changes.length > 0 && <span className="block text-gray-600">{changes.join('; ')}</span>}</p></li> })}</ul>}
      <nav aria-label="Páginas" className="flex justify-between gap-3 p-4">{page > 1 ? <Link href={href(entity, page - 1)} className="btn btn-plain">Más recientes</Link> : <span />}{rows.length > AUDIT_PAGE && <Link href={href(entity, page + 1)} className="btn btn-plain">Más antiguas</Link>}</nav>
    </AppShell>
  )
}
