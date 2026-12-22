import type { Metadata } from 'next'
import { AppShell } from '@/components/app-shell'
import { PrivacyNotice } from '@/components/privacy-notice'
import { getViewer } from '@/lib/auth'

export const metadata: Metadata = { title: 'Aviso de privacidad · LABFIS' }
export default async function PrivacyPage() {
  return <AppShell user={await getViewer()} title="Aviso de privacidad" contentWidth="narrow"><div className="panel m-4 p-5"><PrivacyNotice /></div></AppShell>
}
