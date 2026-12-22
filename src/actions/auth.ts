'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { getSessionUser, requireUser } from '@/lib/auth'
import { allowAttempt } from '@/lib/security/rate-limit'
import { createClient } from '@/lib/supabase/server'
import { passwordSchema } from '@/lib/validation/management'

export type FormState = { error?: string; ok?: boolean; verified?: boolean } | undefined
const TOO_MANY = 'Demasiados intentos. Espera un minuto y vuelve a probar.'

export async function signInAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get('email') ?? '').trim()
  const password = String(formData.get('password') ?? '')
  if (!email || !password || email.length > 200 || password.length > 200) return { error: 'Ingresa tu correo institucional y contraseña.' }
  if (!(await allowAttempt('login', email))) return { error: TOO_MANY }
  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) return { error: error.status === 429 ? TOO_MANY : 'Credenciales inválidas.' }
  redirect('/modules')
}

export async function signOutAction() {
  const supabase = await createClient()
  await supabase.auth.signOut({ scope: 'local' })
  revalidatePath('/', 'layout')
  redirect('/login')
}

const activationSchema = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{20,200}$/), type: z.enum(['invite', 'recovery']), privacy: z.literal('on').optional(),
})
/** The link is single use and only spent when the form is sent, so mail scanners that open links do not burn it. */
export async function activateAction(prev: FormState, formData: FormData): Promise<FormState> {
  const verified = prev?.verified
  const password = passwordSchema.safeParse(formData.get('password'))
  if (!password.success) return { error: password.error.issues[0].message, verified }
  if (password.data !== formData.get('confirmation')) return { error: 'Las contraseñas no coinciden.', verified }
  const link = activationSchema.safeParse(Object.fromEntries(formData))
  if (!link.success) return { error: 'El enlace está incompleto. Ábrelo de nuevo desde el mensaje que recibiste.', verified }
  if (link.data.type === 'invite' && !link.data.privacy) return { error: 'Para activar la cuenta debes aceptar el aviso de privacidad.', verified }
  if (!(await allowAttempt('activate', 'link'))) return { error: TOO_MANY, verified }

  const supabase = await createClient()
  // The link may already be spent if the password was refused on the previous attempt: that session continues.
  if (!(verified && (await getSessionUser()))) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: link.data.token, type: link.data.type })
    if (error) return { error: 'El enlace ya se usó o caducó. Pide uno nuevo a la administración de LABFIS.' }
  }
  const { error } = await supabase.auth.updateUser({ password: password.data })
  if (error) return { error: passwordError(error.code), verified: true }
  if (link.data.privacy) await supabase.rpc('accept_privacy')
  redirect('/modules')
}
const passwordError = (code?: string) => code === 'same_password' ? 'La nueva contraseña debe ser distinta de la anterior.'
  : code === 'weak_password' ? 'Esa contraseña es débil o apareció en una filtración. Elige otra.' : 'No pudimos guardar la contraseña. Intenta nuevamente.'

export async function changePasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser()
  if (!(await allowAttempt('password', user.email))) return { error: TOO_MANY }
  const next = passwordSchema.safeParse(formData.get('password'))
  if (!next.success) return { error: next.error.issues[0].message }
  if (next.data !== formData.get('confirmation')) return { error: 'Las contraseñas no coinciden.' }
  const supabase = await createClient()
  const { error: wrong } = await supabase.auth.signInWithPassword({ email: user.email, password: String(formData.get('current') ?? '').slice(0, 200) })
  if (wrong) return { error: 'La contraseña actual no es correcta.' }
  const { error } = await supabase.auth.updateUser({ password: next.data })
  if (error) return { error: passwordError(error.code) }
  await supabase.auth.signOut({ scope: 'others' })
  return { ok: true }
}

export async function acceptPrivacyAction() {
  const user = await getSessionUser()
  if (!user?.isActive) redirect('/login')
  const { error } = await (await createClient()).rpc('accept_privacy')
  if (error) throw new Error('No se pudo registrar la aceptación.')
  redirect('/modules')
}
