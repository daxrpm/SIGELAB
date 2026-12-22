'use client'
import { useEffect, useState } from 'react'
import { fetchAvailabilityAction, staffSaveReservationAction } from '@/actions/requests'
import { ActionForm, SelectField, TextArea, TextField } from '@/components/form'
import { isoWeekday, RESERVATION_TYPES, SLOT_STATUS_LABEL, slotLabel, TYPE_LABEL } from '@/lib/domain/labels'
import type { AvailabilityCell, CulturalBlock, Lab, TimeSlot } from '@/types'

export interface ReservationValues { id?: string; labId: string; date: string; slotId: string; type: string; attendees: string; reason: string; requesterName?: string }

export function StaffReservationForm({ labs, slots, professors, cultural, today, initial }: {
  labs: Lab[]; slots: TimeSlot[]; professors: { id: string; full_name: string; email: string }[]; cultural: CulturalBlock[]; today: string; initial: ReservationValues
}) {
  const [labId, setLabId] = useState(initial.labId)
  const [date, setDate] = useState(initial.date)
  const [slotId, setSlotId] = useState(initial.slotId)
  const [loaded, setLoaded] = useState<{ date: string; cells: AvailabilityCell[] } | null>(null)
  useEffect(() => {
    let active = true
    fetchAvailabilityAction(date).then((cells) => { if (active) setLoaded({ date, cells }) }).catch(() => { if (active) setLoaded({ date, cells: [] }) })
    return () => { active = false }
  }, [date])
  const lab = labs.find((l) => l.id === labId)
  const own = (slot: number) => initial.id && initial.labId === labId && initial.date === date && Number(initial.slotId) === slot
  const status = (slot: number) => loaded?.date === date ? loaded.cells.find((c) => c.lab_id === labId && c.slot_id === slot)?.status : undefined
  return (
    <ActionForm action={staffSaveReservationAction} values={initial.id ? { id: initial.id } : undefined} submit={initial.id ? 'Guardar cambios' : 'Asignar reserva'}
      success={initial.id ? 'Reserva actualizada. Se avisó al docente.' : 'Reserva asignada'} redirectTo="/admin/reservations/">
      <div className="grid gap-4 sm:grid-cols-2">
        {initial.id ? <p className="text-sm sm:col-span-2">Solicitante: <b>{initial.requesterName}</b></p>
          : <SelectField name="requester" label="A nombre de" className="sm:col-span-2" hint="Déjalo en administración para mantenimiento, exámenes de admisión o eventos sin docente."><option value="">Administración de LABFIS</option>{professors.map((p) => <option key={p.id} value={p.id}>{p.full_name} ({p.email})</option>)}</SelectField>}
        <SelectField name="labId" label="Laboratorio" value={labId} onChange={(e) => setLabId(e.target.value)} className="sm:col-span-2"
          hint={lab ? `Capacidad: ${lab.capacity} personas${lab.is_visible ? '' : '. No es visible para docentes ni estudiantes'}` : undefined}>
          <option value="">Selecciona un laboratorio</option>{labs.map((l) => <option key={l.id} value={l.id}>{l.name}{l.is_visible ? '' : ' (oculto)'}</option>)}
        </SelectField>
        <TextField name="date" label="Fecha" type="date" min={today} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        <SelectField name="slotId" label="Horario" value={slotId} onChange={(e) => setSlotId(e.target.value)}>
          <option value="">Selecciona un horario</option>
          {slots.map((s) => {
            const st = status(s.id), taken = !own(s.id) && (st === 'class' || st === 'reserved' || st === 'unavailable')
            const block = cultural.find((c) => c.weekday === isoWeekday(date) && c.slot_id === s.id)
            return <option key={s.id} value={s.id} disabled={taken}>{slotLabel(s)}{own(s.id) ? ' (actual)' : st && st !== 'free' ? ` (${SLOT_STATUS_LABEL[st].toLowerCase()})` : ''}{block ? `, ${block.label}` : ''}</option>
          })}
        </SelectField>
        <SelectField name="type" label="Tipo de reserva" defaultValue={initial.type}><option value="">Selecciona un tipo</option>{RESERVATION_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}</SelectField>
        <TextField name="attendees" label="Número de asistentes" type="number" inputMode="numeric" min={1} max={lab?.capacity} defaultValue={initial.attendees} />
        <TextArea name="reason" label="Motivo" maxLength={500} defaultValue={initial.reason} className="sm:col-span-2" />
      </div>
    </ActionForm>
  )
}
