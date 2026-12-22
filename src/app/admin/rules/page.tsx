import { PartyPopper, Plus, Trash2 } from 'lucide-react'
import { deleteCulturalAction, saveCulturalAction } from '@/actions/management'
import { AppShell } from '@/components/app-shell'
import { ConfirmButton } from '@/components/confirm-button'
import { ActionForm, SelectField, TextField } from '@/components/form'
import { DialogButton } from '@/components/modal'
import { EmptyState, SectionHeader } from '@/components/ui'
import { requireAdmin } from '@/lib/auth'
import { slotLabel, WEEKDAYS } from '@/lib/domain/labels'
import { createClient } from '@/lib/supabase/server'
import { listCulturalBlocks } from '@/services/availability'
import { listTimeSlots } from '@/services/labs'

export default async function RulesPage() {
  const user = await requireAdmin()
  const db = await createClient()
  const [blocks, slots] = await Promise.all([listCulturalBlocks(db), listTimeSlots(db)])
  return (
    <AppShell user={user} title="Bloque cultural" contentWidth="narrow">
      <SectionHeader title="Horas reservadas para cultura" description="En estas horas no se permiten clases, recuperaciones ni exámenes. Otro evento solo se aprueba con el documento de autorización adjunto.">
        <DialogButton label="Agregar bloque" icon={<Plus size={18} aria-hidden="true" />} className="btn btn-primary">
          <ActionForm action={saveCulturalAction} submit="Agregar bloque" success="Bloque agregado">
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField name="weekday" label="Día" defaultValue="4">{WEEKDAYS.map((d, i) => <option key={d} value={i + 1}>{d}</option>)}</SelectField>
              <SelectField name="slot_id" label="Horario" defaultValue="3">{slots.map((s) => <option key={s.id} value={s.id}>{slotLabel(s)}</option>)}</SelectField>
            </div>
            <TextField name="label" label="Nombre" defaultValue="Jueves cultural" maxLength={60} />
          </ActionForm>
        </DialogButton>
      </SectionHeader>
      {blocks.length === 0 ? <EmptyState icon={<PartyPopper size={26} />} title="Sin bloque cultural">Todas las horas aceptan clases y exámenes.</EmptyState> : <ul className="panel mx-4 mt-3 divide-y divide-gray-200">{blocks.map((b) => <li key={`${b.weekday}-${b.slot_id}`} className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
        <span><b className="block font-semibold">{b.label}</b>{WEEKDAYS[b.weekday - 1]}, {slotLabel(slots.find((s) => s.id === b.slot_id)!)}</span>
        <ConfirmButton action={deleteCulturalAction} values={{ weekday: b.weekday, slot_id: b.slot_id }} label={`Quitar ${b.label}`} title={`Quitar ${b.label}`} confirm="Quitar bloque" success="Bloque quitado" iconOnly icon={<Trash2 size={16} aria-hidden="true" />} className="btn btn-icon text-red-700">Esa hora volverá a aceptar clases y exámenes.</ConfirmButton>
      </li>)}</ul>}
    </AppShell>
  )
}
