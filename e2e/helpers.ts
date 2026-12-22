import { expect, type Page } from '@playwright/test'

// These tests create, approve and delete records: they only run against a local Supabase (`npx supabase start`).
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '', SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ''
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(SUPABASE_URL)) throw new Error('E2E tests need a local Supabase in NEXT_PUBLIC_SUPABASE_URL. They never run against the real project.')

export const DEMO = { student: 'ana.martinez@epn.edu.ec', prof: 'carla.mendoza@epn.edu.ec', prof2: 'diego.salazar@epn.edu.ec', manager: 'lucia.andrade@epn.edu.ec', admin: 'jorge.vasconez@epn.edu.ec' }
export const SHOTS = 'docs/screens'

type Cookies = Awaited<ReturnType<ReturnType<Page['context']>['cookies']>>
const sessions = new Map<string, Cookies>()

export async function signIn(page: Page, email: string) {
  await page.goto('/login')
  await page.getByLabel('Correo institucional').fill(email)
  await page.getByLabel('Contraseña').fill(process.env.DEMO_PASSWORD ?? '')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page).toHaveURL(/\/modules/)
}
/** Signs in once per account and reuses the session: the login form limits repeated attempts. */
export async function login(page: Page, email: string) {
  const saved = sessions.get(email)
  if (saved) { await page.context().addCookies(saved); await page.goto('/modules'); await expect(page).toHaveURL(/\/modules/) }
  else { await signIn(page, email); sessions.set(email, await page.context().cookies()) }
  await dismissNotices(page)
}
/** Teachers get a dialog with unseen decisions. */
export async function dismissNotices(page: Page) {
  await page.waitForLoadState('networkidle')
  const ok = page.getByRole('button', { name: 'Entendido' })
  if (await ok.isVisible()) { await ok.click(); await page.waitForLoadState('networkidle') }
}
export const shot = (page: Page, name: string) => page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: false })

/** A Wednesday (no weekly classes are seeded on that day) at least `minDays` ahead. */
export function nextWednesday(minDays = 1) { return nextWeekday(3, minDays) }
export function nextWeekday(day: number, minDays = 1) {
  const d = new Date(Date.now() - 5 * 3600_000); d.setUTCDate(d.getUTCDate() + minDays)
  while (d.getUTCDay() !== day) d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}
