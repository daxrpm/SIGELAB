import { AppShell } from '@/components/app-shell'
import { requireStaff } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { listLabs } from '@/services/labs'
import { LabForm } from '../lab-form'

export default async function NewLab() {
  const user = await requireStaff()
  const numbers = (await listLabs(await createClient())).map((l) => Number(l.code.slice(4)) || 0)
  return <AppShell user={user} title="Nuevo laboratorio" back="/admin/laboratories" contentWidth="narrow" hideNav>
    <div className="panel m-4 p-4"><LabForm nextCode={`LAB-${String(Math.max(0, ...numbers) + 1).padStart(2, '0')}`} /></div>
  </AppShell>
}
