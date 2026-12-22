import { notFound, redirect } from 'next/navigation'
import { AppShell } from '@/components/app-shell'
import { requireStaff } from '@/lib/auth'
import { todayLocal } from '@/lib/domain/labels'
import { createClient } from '@/lib/supabase/server'
import { listCulturalBlocks } from '@/services/availability'
import { listLabs, listTimeSlots } from '@/services/labs'
import { getReservation } from '@/services/management'
import { StaffReservationForm } from '../../staff-reservation-form'

export default async function EditReservation({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireStaff()
  const { id } = await params
  const db = await createClient(), today = todayLocal()
  const [r, labs, slots, cultural] = await Promise.all([getReservation(db, id), listLabs(db), listTimeSlots(db), listCulturalBlocks(db)])
  if (!r) notFound()
  if (r.status !== 'pending' && r.status !== 'approved') redirect(`/admin/reservations/${id}`)
  return (
    <AppShell user={user} title={`Editar ${r.code}`} back={`/admin/reservations/${id}`} contentWidth="narrow" hideNav>
      <div className="panel m-4 p-4">
        <StaffReservationForm labs={labs} slots={slots} professors={[]} cultural={cultural} today={today}
          initial={{ id: r.id, labId: r.lab_id, date: r.date, slotId: String(r.slot_id), type: r.reservation_type, attendees: String(r.attendees), reason: r.reason, requesterName: r.requester_name }} />
      </div>
    </AppShell>
  )
}
