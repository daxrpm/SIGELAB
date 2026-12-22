import { AppShell } from '@/components/app-shell'
import Link from '@/components/navigation-link'
import { Details } from '@/components/request-details'
import { requireUser } from '@/lib/auth'
import { formatDateTime, ROLE_LABEL } from '@/lib/domain/labels'
import { PasswordForm } from './password-form'

export default async function AccountPage() {
  const user = await requireUser()
  return <AppShell user={user} title="Mi cuenta" contentWidth="narrow">
    <h2 className="px-4 pt-4 font-bold">Tus datos</h2>
    <Details rows={[['Nombre', user.fullName], ['Correo', user.email], ['Rol', ROLE_LABEL[user.role]], ['Aviso de privacidad aceptado', user.privacyAcceptedAt ? formatDateTime(user.privacyAcceptedAt) : 'Pendiente']]} />
    <p className="px-4 pt-2 text-sm text-gray-600">Para corregir tus datos escribe a la administración de LABFIS. <Link href="/privacidad" className="font-semibold text-brand underline">Leer el aviso de privacidad</Link></p>
    <h2 className="px-4 pt-6 font-bold">Cambiar contraseña</h2>
    <div className="panel m-4 mt-2 p-4"><PasswordForm /></div>
  </AppShell>
}
