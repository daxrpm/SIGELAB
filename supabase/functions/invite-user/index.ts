// Issues single-use access links. The secret key never leaves Supabase: the web app only holds the publishable key.
import { createClient } from 'npm:@supabase/supabase-js@2'

const ROLES = ['professor', 'lab_manager', 'admin']
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })

Deno.serve(async (req) => {
  if (req.method !== 'POST') return reply(405, { error: 'METHOD_NOT_ALLOWED' })
  const authorization = req.headers.get('Authorization')
  if (!authorization) return reply(401, { error: 'NOT_AUTHENTICATED' })

  const url = Deno.env.get('SUPABASE_URL')!
  const options = { auth: { persistSession: false, autoRefreshToken: false } }
  const caller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { ...options, global: { headers: { Authorization: authorization } } })
  // PostgREST verifies the JWT signature and the database decides: active administrators only.
  const { data: isAdmin, error: authError } = await caller.rpc('is_admin')
  if (authError || isAdmin !== true) return reply(403, { error: 'FORBIDDEN' })

  const body = await req.json().catch(() => null)
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
  if (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply(400, { error: 'INVALID_EMAIL' })

  const { error: auditError } = await caller.rpc('audit_access_link', { p_email: email })
  if (auditError) return reply(500, { error: 'AUDIT_FAILED' })
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, options)

  if (body.action === 'recovery') {
    const { data, error } = await admin.auth.admin.generateLink({ type: 'recovery', email })
    if (error || !data.properties) return reply(404, { error: 'USER_NOT_FOUND' })
    return reply(200, { tokenHash: data.properties.hashed_token, type: 'recovery' })
  }
  if (body.action !== 'invite') return reply(400, { error: 'INVALID_ACTION' })

  const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : ''
  if (fullName.length < 2 || fullName.length > 120 || !ROLES.includes(body.role)) return reply(400, { error: 'MISSING_FIELDS' })
  const { data, error } = await admin.auth.admin.generateLink({ type: 'invite', email, options: { data: { full_name: fullName } } })
  if (error || !data.user || !data.properties) {
    return reply(error?.code === 'email_exists' ? 409 : 502, { error: error?.code === 'email_exists' ? 'EMAIL_EXISTS' : 'INVITE_FAILED' })
  }
  // Role assignment runs as the administrator, so the database re-checks it and audits who did it.
  const { error: roleError } = await caller.rpc('admin_update_user', { p_user: data.user.id, p_full_name: fullName, p_role: body.role, p_active: true })
  if (roleError) return reply(500, { error: 'ROLE_FAILED' })
  return reply(200, { tokenHash: data.properties.hashed_token, type: 'invite' })
})
