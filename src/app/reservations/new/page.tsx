import { AppShell } from '@/components/app-shell'
import { requireRole } from '@/lib/auth'
import { clampDate, todayLocal } from '@/lib/domain/labels'
import { createClient } from '@/lib/supabase/server'
import { listCulturalBlocks } from '@/services/availability'
import { listLabs, listTimeSlots } from '@/services/labs'
import { ReservationForm } from './reservation-form'

export default async function NewReservationPage({ searchParams }: { searchParams: Promise<{ lab?: string; date?: string; slot?: string }> }) {
  const user = await requireRole('professor')
  const sp = await searchParams
  const db = await createClient()
  const [labs, slots, cultural] = await Promise.all([listLabs(db), listTimeSlots(db), listCulturalBlocks(db)])
  const today = todayLocal()
  const date = clampDate(sp.date, today)
  return (
    <AppShell contentWidth="narrow" user={user} title="Nueva reserva" back="/availability" hideNav>
      <ReservationForm labs={labs} slots={slots} cultural={cultural} initial={{ labId: labs.find((l) => l.id === sp.lab)?.id ?? '', date, slotId: /^[1-7]$/.test(sp.slot ?? '') ? Number(sp.slot) : null }} today={today} />
    </AppShell>
  )
}
