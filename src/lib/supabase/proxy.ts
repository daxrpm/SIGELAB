import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { contentSecurityPolicy, SECURITY_HEADERS } from '@/lib/security/headers'

/** Read-only pages for visitors without an account. Everything else needs a session. */
const PUBLIC_PATHS = ['/login', '/laboratories', '/availability', '/horarios', '/scan', '/privacidad', '/activar', '/cuenta-inactiva']
export const isPublicPath = (path: string) => path === '/' || PUBLIC_PATHS.some((p) => path === p || path.startsWith(`${p}/`))

/** Refreshes the Supabase session cookie, adds security headers and sends anonymous visitors to /login. */
export async function updateSession(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID())
  const csp = contentSecurityPolicy(nonce)
  request.headers.set('x-nonce', nonce)
  request.headers.set('Content-Security-Policy', csp) // Next.js reads the nonce from here
  let response = NextResponse.next({ request })
  const authHeaders = new Headers()
  const secure = (r: NextResponse) => {
    authHeaders.forEach((value, name) => r.headers.set(name, value))
    r.headers.set('Content-Security-Policy', csp)
    Object.entries(SECURITY_HEADERS).forEach(([name, value]) => r.headers.set(name, value))
    return r
  }
  const redirectTo = (path: string) => {
    const url = request.nextUrl.clone(); url.pathname = path; url.search = ''
    const redirect = NextResponse.redirect(url)
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie))
    return secure(redirect)
  }
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list, headers) {
        list.forEach(({ name, value }) => request.cookies.set(name, value))
        const existingCookies = response.cookies.getAll()
        response = NextResponse.next({ request })
        existingCookies.forEach((cookie) => response.cookies.set(cookie))
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
        Object.entries(headers).forEach(([name, value]) => authHeaders.set(name, value))
      },
    },
  })
  const { data } = await supabase.auth.getClaims()
  const path = request.nextUrl.pathname
  if (!data?.claims && !isPublicPath(path)) return redirectTo('/login')
  if (data?.claims && path === '/login') return redirectTo('/')
  return secure(response)
}
