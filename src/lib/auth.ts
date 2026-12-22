import { redirect } from 'next/navigation'
import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import { isStaff } from '@/lib/domain/labels'
import type { Role, SessionUser, Viewer } from '@/types'

export const STAFF: Role[] = ['admin', 'lab_manager']

/** Role is read from the profiles table (server side, RLS) — never from the client. */
export const getSessionUser = cache(async (): Promise<Viewer> => {
  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  const id = claims?.claims.sub
  if (!id) return null
  const { data } = await supabase.from('profiles').select('full_name, email, role, is_active, privacy_accepted_at').eq('id', id).maybeSingle()
  if (!data) return null
  return { id, email: data.email, fullName: data.full_name, role: data.role as Role, isActive: data.is_active, privacyAcceptedAt: data.privacy_accepted_at }
})

/** For public pages: the signed-in person, or null for visitors and deactivated accounts. */
export async function getViewer(): Promise<Viewer> {
  const user = await getSessionUser()
  return user?.isActive ? user : null
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser()
  // A valid session without a profile must not bounce between /login and here.
  if (!user) redirect((await hasSession()) ? '/cuenta-inactiva' : '/login')
  if (!user.isActive) redirect('/cuenta-inactiva')
  if (!user.privacyAcceptedAt) redirect('/bienvenida')
  return user
}
async function hasSession() {
  const { data } = await (await createClient()).auth.getClaims()
  return Boolean(data?.claims)
}

/** Redirects to the "Acceso restringido" screen when the role is not allowed. */
export async function requireRole(...roles: Role[]): Promise<SessionUser> {
  const user = await requireUser()
  if (!roles.includes(user.role)) redirect(`/restricted?from=${roles.includes('admin') ? (roles.length === 1 ? 'admin' : 'staff') : 'own'}`)
  return user
}
export const requireStaff = () => requireRole(...STAFF)
export const requireAdmin = () => requireRole('admin')

export const homePathFor = (role: Role) => (isStaff(role) ? '/admin' : '/laboratories')
