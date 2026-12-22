import { redirect } from 'next/navigation'
import { acceptPrivacyAction, signOutAction } from '@/actions/auth'
import { PrivacyNotice } from '@/components/privacy-notice'
import { getSessionUser } from '@/lib/auth'

/** Shown once, before the first use of an account. */
export default async function WelcomePage() {
  const user = await getSessionUser()
  if (!user) redirect('/login')
  if (!user.isActive) redirect('/cuenta-inactiva')
  if (user.privacyAcceptedAt) redirect('/modules')
  return <main className="mx-auto w-full max-w-2xl p-4 py-8">
    <h1 className="text-2xl font-bold text-brand">Hola, {user.fullName}</h1>
    <p className="mt-1 text-gray-700">Antes de empezar, revisa cómo cuidamos tus datos.</p>
    <div className="panel my-4 p-5"><PrivacyNotice /></div>
    <div className="flex flex-wrap justify-end gap-2">
      <form action={signOutAction}><button className="btn btn-plain">Ahora no, salir</button></form>
      <form action={acceptPrivacyAction}><button className="btn btn-primary">Acepto y continúo</button></form>
    </div>
  </main>
}
