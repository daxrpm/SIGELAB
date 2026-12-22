'use client'
import { useState } from 'react'
import { usePathname } from 'next/navigation'
import { BookOpen, CalendarCheck2, CalendarDays, CalendarRange, ClipboardList, FlaskConical, Home, Inbox, Menu, PartyPopper, Printer, ScanLine, ScrollText, ShieldBan, Users } from 'lucide-react'
import { Modal } from '@/components/modal'
import Link from '@/components/navigation-link'
import { isActive, mobileItems, navigationFor, type NavIcon, type NavItem } from '@/lib/domain/navigation'
import type { Role } from '@/types'

const ICONS: Record<NavIcon, typeof Home> = {
  home: Home, inbox: Inbox, reservations: CalendarCheck2, availability: CalendarDays, labs: FlaskConical, schedule: CalendarRange,
  subjects: BookOpen, blocks: ShieldBan, users: Users, rules: PartyPopper, audit: ScrollText, requests: ClipboardList, print: Printer,
}

export function BottomNav({ role, pending = 0, hideOnMobile = false }: { role: Role | null; pending?: number; hideOnMobile?: boolean }) {
  const path = usePathname()
  const [open, setOpen] = useState(false)
  const groups = navigationFor(role)
  const { shown, more } = mobileItems(groups)
  const link = (item: NavItem, mobile: boolean) => {
    const Icon = ICONS[item.icon], active = isActive(item, path)
    return (
      <Link key={item.href} href={item.href} aria-current={active ? 'page' : undefined}
        className={`app-nav-item flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${mobile ? 'flex' : 'app-nav-wide'} ${active ? 'text-brand' : 'text-gray-500'}`}>
        <span className="relative"><Icon size={20} aria-hidden="true" />{item.icon === 'inbox' && pending > 0 && <span data-testid="pending-badge" className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-700 px-1 text-[10px] font-bold text-white"><span className="sr-only">Pendientes: </span>{pending > 99 ? '99+' : pending}</span>}</span>{item.label}
      </Link>
    )
  }
  const scanner = (
    <div key="scan" className="app-nav-scanner flex flex-1 flex-col items-center">
      <Link href="/scan" aria-label="Escanear QR" aria-current={path.startsWith('/scan') ? 'page' : undefined} className="app-nav-scan-link -mt-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand text-white shadow-lg"><ScanLine size={22} aria-hidden="true" /><span className="app-nav-scan-label">Escanear QR</span></Link>
      <span className="app-nav-mobile-label pb-2 pt-0.5 text-[11px] font-medium text-gray-700" aria-hidden="true">Escanear QR</span>
    </div>
  )
  let position = 0
  return (
    <nav className={`app-navigation${hideOnMobile ? ' app-navigation--desktop-only' : ''}`} aria-label="Navegación principal" data-role={role ?? 'visitor'}>
      <Link href={role ? '/modules' : '/laboratories'} className="app-nav-brand" aria-label={role ? 'LABFIS, ver todos los módulos' : 'LABFIS, inicio'}>
        <FlaskConical size={24} aria-hidden="true" /><span><b>LABFIS</b><span className="block text-xs font-normal text-gray-500">Gestión de espacios</span></span>
      </Link>
      {groups.map((group, i) => <div key={group.title ?? i} role="group" aria-label={group.title} className="contents">
        {group.title && <p className="app-nav-group" aria-hidden="true">{group.title}</p>}
        {group.items.flatMap((item) => {
          const mobile = shown.includes(item.href)
          if (mobile) position++
          return mobile && position === 2 ? [link(item, mobile), scanner] : [link(item, mobile)]
        })}
      </div>)}
      <Link href="/scan" aria-current={path.startsWith('/scan') ? 'page' : undefined} className={`app-nav-item app-nav-wide mt-3 font-medium ${path.startsWith('/scan') ? 'text-brand' : 'text-gray-500'}`}><ScanLine size={20} aria-hidden="true" />Escanear QR</Link>
      {more && <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className="app-nav-item app-nav-more flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium text-gray-500"><Menu size={20} aria-hidden="true" />Más</button>}
      {open && <Modal title="Todas las secciones" onClose={() => setOpen(false)}>
        <div className="space-y-5">
          {groups.map((group, i) => <section key={group.title ?? i}>
            {group.title && <h3 className="mb-1 text-sm font-semibold text-gray-500">{group.title}</h3>}
            <ul className="grid grid-cols-2 gap-2">{group.items.map((item) => {
              const Icon = ICONS[item.icon]
              return <li key={item.href}><Link href={item.href} onClick={() => setOpen(false)} aria-current={isActive(item, path) ? 'page' : undefined} className="btn btn-plain w-full !justify-start"><Icon size={18} aria-hidden="true" />{item.label}</Link></li>
            })}</ul>
          </section>)}
        </div>
      </Modal>}
    </nav>
  )
}
