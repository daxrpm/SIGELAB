import { getCloudflareContext } from '@opennextjs/cloudflare'
import { headers } from 'next/headers'

interface RateLimiter { limit(options: { key: string }): Promise<{ success: boolean }> }
const LIMIT = 8, WINDOW_MS = 60_000
const attempts = new Map<string, { count: number; resetAt: number }>()

/** Fixed window kept in this process: used outside Cloudflare (local development, tests). */
export function allowInMemory(key: string, now = Date.now()): boolean {
  if (attempts.size > 5000) for (const [k, v] of attempts) if (v.resetAt <= now) attempts.delete(k)
  const entry = attempts.get(key)
  if (!entry || entry.resetAt <= now) { attempts.set(key, { count: 1, resetAt: now + WINDOW_MS }); return true }
  return ++entry.count <= LIMIT
}

function binding(): RateLimiter | undefined {
  try { return (getCloudflareContext().env as { AUTH_LIMITER?: RateLimiter }).AUTH_LIMITER }
  catch { return undefined } // not running on Cloudflare
}

/** Slows down password guessing per address and account. Supabase Auth applies its own limits on top. */
export async function allowAttempt(scope: string, account: string): Promise<boolean> {
  const ip = (await headers()).get('cf-connecting-ip') ?? 'local'
  const key = `${scope}:${ip}:${account.toLowerCase()}`
  const limiter = binding()
  return limiter ? (await limiter.limit({ key })).success : allowInMemory(key)
}
