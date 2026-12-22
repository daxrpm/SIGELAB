import { isStaff } from '@/lib/domain/labels'
import type { Role } from '@/types'

export type NavIcon = 'home' | 'inbox' | 'reservations' | 'availability' | 'labs' | 'schedule' | 'subjects' | 'blocks' | 'users' | 'rules' | 'audit' | 'requests' | 'print'
export interface NavItem { href: string; label: string; icon: NavIcon; match?: string[]; exact?: boolean }
export interface NavGroup { title?: string; items: NavItem[] }

const AVAILABILITY: NavItem = { href: '/availability', label: 'Disponibilidad', icon: 'availability' }

/** What each role sees. Permissions are enforced by the pages and the database, not here. */
export function navigationFor(role: Role | null): NavGroup[] {
  if (role && isStaff(role)) {
    const groups: NavGroup[] = [
      { items: [{ href: '/admin', label: 'Inicio', icon: 'home', exact: true }] },
      { title: 'Reservas', items: [
        { href: '/admin/requests', label: 'Solicitudes', icon: 'inbox' },
        { href: '/admin/reservations', label: 'Reservas', icon: 'reservations' },
        AVAILABILITY,
      ] },
      { title: 'Espacios', items: [
        { href: '/admin/laboratories', label: 'Laboratorios', icon: 'labs', match: ['/admin/laboratories', '/laboratories'] },
        { href: '/admin/schedules', label: 'Horarios de clase', icon: 'schedule', match: ['/admin/schedules', '/horarios'] },
        { href: '/admin/subjects', label: 'Carreras y materias', icon: 'subjects' },
        { href: '/admin/blocks', label: 'Bloqueos', icon: 'blocks' },
      ] },
    ]
    if (role === 'admin') groups.push({ title: 'Sistema', items: [
      { href: '/admin/users', label: 'Usuarios', icon: 'users' },
      { href: '/admin/rules', label: 'Bloque cultural', icon: 'rules' },
      { href: '/admin/audit', label: 'Auditoría', icon: 'audit' },
    ] })
    return groups
  }
  const items: NavItem[] = [{ href: '/laboratories', label: 'Laboratorios', icon: 'labs' }, AVAILABILITY]
  if (role === 'professor') items.push({ href: '/my-requests', label: 'Mis solicitudes', icon: 'requests', match: ['/my-requests', '/reservations'] })
  items.push({ href: '/horarios', label: 'Horarios', icon: 'print' })
  return [{ items }]
}
/** Phones show two items on each side of the scanner; the rest lives under "Más". */
export function mobileItems(groups: NavGroup[]): { shown: string[]; more: boolean } {
  const all = groups.flatMap((g) => g.items.map((i) => i.href))
  return all.length <= 4 ? { shown: all, more: false } : { shown: all.slice(0, 3), more: true }
}
export const isActive = (item: NavItem, path: string) =>
  item.exact ? path === item.href : (item.match ?? [item.href]).some((m) => path === m || path.startsWith(`${m}/`))
