import { revalidatePath } from 'next/cache'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { z } from 'zod'
import { requireRole } from '@/lib/auth'
import { DbError, dbErrorMessage } from '@/lib/domain/errors'
import { createClient } from '@/lib/supabase/server'
import { fieldErrors } from '@/lib/validation/reservation'
import type { ActionResult, Role, SessionUser } from '@/types'

/** Role check → validation → work → refresh. The database checks permissions again. */
export async function runAction<S extends z.ZodType, T>(
  roles: Role[], schema: S, raw: unknown,
  work: (db: SupabaseClient, input: z.output<S>, user: SessionUser) => Promise<T>,
): Promise<ActionResult<T>> {
  const user = await requireRole(...roles) // redirects, so it stays outside the try block
  const parsed = schema.safeParse(raw)
  if (!parsed.success) return { ok: false, error: 'Revisa los campos marcados.', fieldErrors: fieldErrors(parsed.error) }
  try {
    const data = await work(await createClient(), parsed.data, user)
    revalidatePath('/', 'layout')
    return { ok: true, data }
  } catch (error) {
    if (!(error instanceof DbError)) console.error('Action failed', error instanceof Error ? error.name : 'unknown')
    return { ok: false, error: error instanceof DbError ? dbErrorMessage(error.message, error.pgCode) : dbErrorMessage(null) }
  }
}
