import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { CalendarRange } from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import Link from '@/components/navigation-link'
import { PrintButton } from '@/components/print-button'
import { TimetableSheet } from '@/components/timetable-sheet'
import { getViewer } from '@/lib/auth'
import { isStaff } from '@/lib/domain/labels'
import { createClient } from '@/lib/supabase/server'
import { getLab, getLabSchedule, listTimeSlots } from '@/services/labs'
import { siteOrigin } from '@/lib/site'

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  return { title: `Horario ${(await params).code} · LABFIS` } // also the file name when saving as PDF
}
export default async function TimetablePage({ params }: { params: Promise<{ code: string }> }) {
  const [user, { code }, db, origin] = await Promise.all([getViewer(), params, createClient(), siteOrigin()])
  const lab = await getLab(db, code)
  if (!lab) notFound()
  const [entries, slots] = await Promise.all([getLabSchedule(db, lab.id), listTimeSlots(db)])
  return (
    <AppShell user={user} title={`Horario de ${lab.name}`} back="/horarios">
      <div className="no-print flex flex-wrap gap-2 px-4 pt-4"><PrintButton />
        <Link href={`/laboratories/${lab.code}`} className="btn btn-plain">Ver laboratorio</Link>
        {isStaff(user?.role) && <Link href={`/admin/schedules?lab=${lab.id}`} className="btn btn-plain"><CalendarRange size={18} aria-hidden="true" />Editar horario</Link>}</div>
      <TimetableSheet lab={lab} entries={entries} slots={slots} origin={origin} />
    </AppShell>
  )
}
