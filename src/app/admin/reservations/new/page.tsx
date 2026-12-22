import { AppShell } from '@/components/app-shell'
import { requireStaff } from '@/lib/auth'
import { clampDate, todayLocal } from '@/lib/domain/labels'
import { createClient } from '@/lib/supabase/server'
import { listCulturalBlocks } from '@/services/availability'
import { listLabs, listTimeSlots } from '@/services/labs'
import { listProfessors } from '@/services/management'
import { StaffReservationForm } from '../staff-reservation-form'

export default async function NewStaffReservation({ searchParams }: { searchParams: Promise<{ lab?: string; date?: string; slot?: string }> }) {
  const user = await requireStaff()
  const sp = await searchParams
  const db = await createClient(), today = todayLocal()
  const [labs, slots, professors, cultural] = await Promise.all([listLabs(db), listTimeSlots(db), listProfessors(db), listCulturalBlocks(db)])
  return (
    <AppShell user={user} title="Asignar reserva" back="/admin/reservations" contentWidth="narrow" hideNav>
      <div className="panel m-4 p-4">
        <p className="mb-4 text-sm text-gray-600">La reserva queda aprobada al guardarla y el docente recibe un aviso.</p>
        <StaffReservationForm labs={labs} slots={slots} professors={professors} cultural={cultural} today={today}
          initial={{ labId: labs.find((l) => l.id === sp.lab)?.id ?? '', date: clampDate(sp.date, today), slotId: /^[1-7]$/.test(sp.slot ?? '') ? sp.slot! : '', type: '', attendees: '', reason: '' }} />
      </div>
    </AppShell>
  )
}
