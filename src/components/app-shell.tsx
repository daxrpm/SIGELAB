import Link from '@/components/navigation-link'
import { ArrowLeft, Bell, LogIn, LogOut, UserRound } from 'lucide-react'
import { Suspense, type ReactNode } from 'react'
import { signOutAction } from '@/actions/auth'
import { isStaff, ROLE_LABEL } from '@/lib/domain/labels'
import { createClient } from '@/lib/supabase/server'
import { listDueNotices, unreadCount } from '@/services/requests'
import type { Viewer } from '@/types'
import { BottomNav } from './bottom-nav'
import { NoticeDialog } from './notice-dialog'
import { RefreshOnFocus } from './refresh-on-focus'

const ICON = 'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg'

async function NotificationLink() {
  const unread = await unreadCount(await createClient())
  return <Link href="/notifications" aria-label={`Notificaciones${unread ? ` (${unread} sin leer)` : ''}`} className={`relative ${ICON}`}>
    <Bell size={20} aria-hidden="true" />
    {unread > 0 && <span data-testid="unread-badge" className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full border-2 border-brand bg-red-400" />}
  </Link>
}
async function StaffNav({ hideOnMobile, role }: { hideOnMobile?: boolean; role: 'admin' | 'lab_manager' }) {
  const db = await createClient()
  const { count } = await db.from('reservation_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending')
  return <BottomNav role={role} pending={count ?? 0} hideOnMobile={hideOnMobile} />
}
async function Notices() {
  const items = await listDueNotices(await createClient()).catch(() => []) // a failed reminder must not break the page
  return items.length ? <NoticeDialog key={items[0].id} items={items} /> : null
}

/** The navigation comes first in the document because it is drawn first: Tab follows what people see. */
export function AppShell({ user, title, back, children, hideNav, bare, contentWidth = 'wide' }: {
  user: Viewer; title: string; back?: string | false; children: ReactNode
  /** Hides the bar on phones only. */ hideNav?: boolean
  /** Outside the module: no navigation at all. */ bare?: boolean
  contentWidth?: 'wide' | 'narrow'
}) {
  const role = user?.role ?? null
  return (
    <div className={`app-shell${bare ? ' app-shell--bare' : ''}`}>
      <a href="#main-content" className="skip-link">Saltar al contenido</a>
      {!bare && (role && isStaff(role)
        ? <Suspense fallback={<BottomNav role={role} hideOnMobile={hideNav} />}><StaffNav role={role as 'admin' | 'lab_manager'} hideOnMobile={hideNav} /></Suspense>
        : <BottomNav role={role} hideOnMobile={hideNav} />)}
      <header className="app-header sticky top-0 z-30 flex items-center gap-1 bg-brand px-3 py-3 text-white">
        {back && <Link href={back} aria-label="Volver" className={ICON}><ArrowLeft size={20} aria-hidden="true" /></Link>}
        <div className="min-w-0 flex-1 px-1">
          <h1 className="truncate text-lg font-bold leading-tight">{title}</h1>
          <p className="truncate text-xs text-white/85">{user ? `${user.fullName}, ${ROLE_LABEL[user.role].toLowerCase()}` : 'Consulta pública'}</p>
        </div>
        {user ? <>
          <Suspense fallback={<Link href="/notifications" aria-label="Notificaciones" className={ICON}><Bell size={20} aria-hidden="true" /></Link>}><NotificationLink /></Suspense>
          <Link href="/cuenta" aria-label="Mi cuenta" title="Mi cuenta" className={ICON}><UserRound size={20} aria-hidden="true" /></Link>
          <form action={signOutAction}><button aria-label="Cerrar sesión" title="Cerrar sesión" className={ICON}><LogOut size={20} aria-hidden="true" /></button></form>
        </> : <Link href="/login" className="btn btn-sm border-white/40 text-white"><LogIn size={16} aria-hidden="true" />Ingresar</Link>}
      </header>
      <main id="main-content" tabIndex={-1} className="app-main"><div className={`page-content page-content--${contentWidth}`}>{children}</div></main>
      {user?.role === 'professor' && <Suspense fallback={null}><Notices /></Suspense>}
      {user && <RefreshOnFocus />}
    </div>
  )
}
