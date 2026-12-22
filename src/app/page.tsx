import { redirect } from 'next/navigation'
import { getSessionUser } from '@/lib/auth'

/** Staff and teachers start in the module menu; everyone else in the public catalogue. */
export default async function Home() {
  redirect((await getSessionUser()) ? '/modules' : '/laboratories')
}
