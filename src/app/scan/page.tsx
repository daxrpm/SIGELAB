import { AppShell } from '@/components/app-shell'
import { getViewer } from '@/lib/auth'
import { isStaff } from '@/lib/domain/labels'
import { QrScanner } from './qr-scanner'

export default async function ScanPage() {
  const user = await getViewer()
  return <AppShell contentWidth="narrow" user={user} title="Escanear QR" back="/laboratories" hideNav><QrScanner showExamples={isStaff(user?.role)} /></AppShell>
}
