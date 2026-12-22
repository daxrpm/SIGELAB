import { CalendarOff, Plus, Trash2 } from 'lucide-react'
import { clearBlocksAction, deleteBlockAction, saveBlocksAction } from '@/actions/management'
import { AppShell } from '@/components/app-shell'
import { ConfirmButton } from '@/components/confirm-button'
import { ActionForm, CheckField, CheckGroup, TextField } from '@/components/form'
import { DialogButton } from '@/components/modal'
import { EmptyState, SectionHeader } from '@/components/ui'
import { requireStaff } from '@/lib/auth'
import { formatLongDate, isValidIsoDate, slotShort, todayLocal } from '@/lib/domain/labels'
import { createClient } from '@/lib/supabase/server'
import { listLabs, listTimeSlots } from '@/services/labs'
import { BLOCKS_SHOWN, listBlocks } from '@/services/management'

export default async function BlocksPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const user = await requireStaff()
  const { from } = await searchParams
  const db = await createClient(), today = todayLocal(), since = isValidIsoDate(from) && from > today ? from : today
  const [blocks, labs, slots] = await Promise.all([listBlocks(db, since), listLabs(db), listTimeSlots(db)])
  const cut = blocks.length >= BLOCKS_SHOWN
  const dates = [...new Set(blocks.map((b) => b.date))]
  return (
    <AppShell user={user} title="Bloqueos">
      <SectionHeader title="Fechas sin servicio" description="Mantenimiento, feriados o admisión. Nadie puede solicitar un laboratorio bloqueado.">
        {blocks.length > 0 && <DialogButton label="Quitar varios" icon={<Trash2 size={18} aria-hidden="true" />} wide>
          <ActionForm action={clearBlocksAction} submit="Quitar bloqueos" success="Bloqueos quitados" danger>
            <p className="text-sm">Se quitan todos los bloqueos de esos laboratorios entre las dos fechas. Los bloques vuelven a su horario normal.</p>
            <div className="grid gap-4 sm:grid-cols-2"><TextField name="from" label="Desde" type="date" min={today} defaultValue={blocks[0].date} /><TextField name="to" label="Hasta" type="date" min={today} defaultValue={blocks[blocks.length - 1].date} /></div>
            <CheckGroup name="labs" legend="Laboratorios" options={labs.map((l) => ({ value: l.id, label: l.name }))} />
          </ActionForm>
        </DialogButton>}
        <DialogButton label="Bloquear fechas" icon={<Plus size={18} aria-hidden="true" />} className="btn btn-primary" wide>
          <ActionForm action={saveBlocksAction} submit="Bloquear" success="Bloqueo guardado">
            <TextField name="reason" label="Motivo" placeholder="Mantenimiento de equipos" maxLength={120} autoFocus />
            <div className="grid gap-4 sm:grid-cols-2"><TextField name="from" label="Desde" type="date" min={today} defaultValue={today} /><TextField name="to" label="Hasta" type="date" min={today} defaultValue={today} /></div>
            <CheckField name="skipWeekends" label="Omitir sábados y domingos" defaultChecked />
            <CheckGroup name="labs" legend="Laboratorios" options={labs.map((l) => ({ value: l.id, label: l.name }))} />
            <CheckGroup name="slots" legend="Horarios" options={slots.map((s) => ({ value: String(s.id), label: slotShort(s) }))} selected={slots.map((s) => String(s.id))} columns="grid-cols-2 sm:grid-cols-4" />
          </ActionForm>
        </DialogButton>
      </SectionHeader>
      <form action="/admin/blocks" className="flex flex-wrap items-end gap-2 px-4 pt-3"><label className="field">Mostrar desde<input type="date" name="from" min={today} defaultValue={since} className="input" /></label><button className="btn btn-plain">Mostrar</button></form>
      {cut && <p role="status" className="px-4 pt-2 text-sm text-orange-800">Se muestran los primeros {BLOCKS_SHOWN} bloqueos. Para ver los siguientes, elige una fecha posterior.</p>}
      {dates.length === 0 ? <EmptyState icon={<CalendarOff size={26} />} title="No hay bloqueos próximos">Todos los laboratorios atienden con su horario normal.</EmptyState> : <div className="mt-3 space-y-4 px-4">
        {dates.map((date) => { const day = blocks.filter((b) => b.date === date)
          return <section key={date} className="panel overflow-hidden"><h3 className="px-4 pt-3 font-bold">{formatLongDate(date)}</h3>
            <ul className="mt-1 divide-y divide-gray-100">{labs.filter((l) => day.some((b) => b.lab_id === l.id)).map((l) => { const items = day.filter((b) => b.lab_id === l.id)
              return <li key={l.id} className="px-4 py-2 text-sm"><p><b className="font-semibold">{l.name}</b> <span className="text-gray-600">{[...new Set(items.map((b) => b.reason).filter(Boolean))].join(', ')}</span></p>
                <ul className="mt-1 flex flex-wrap gap-1.5">{items.map((b) => { const s = slots.find((x) => x.id === b.slot_id)!
                  return <li key={b.slot_id} className="tag !pr-0">{slotShort(s)}<ConfirmButton action={deleteBlockAction} values={{ lab_id: b.lab_id, date: b.date, slot_id: b.slot_id }} label={`Quitar bloqueo de ${l.name}, ${slotShort(s)}`} title="Quitar bloqueo" confirm="Quitar bloqueo" success="Bloqueo quitado" iconOnly icon={<Trash2 size={14} aria-hidden="true" />} className="inline-flex h-8 w-8 items-center justify-center rounded-full text-red-700" danger={false}>{l.name} volverá a aceptar reservas ese día de {slotShort(s)}.</ConfirmButton></li> })}</ul></li> })}</ul>
          </section> })}
      </div>}
    </AppShell>
  )
}
