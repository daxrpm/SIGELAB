'use client'
import { useEffect, useMemo, useState, useTransition } from 'react'
import Link from '@/components/navigation-link'
import { CheckCircle2, FileUp, X, XCircle } from 'lucide-react'
import { attachDocumentAction, createRequestAction, fetchAvailabilityAction } from '@/actions/requests'
import { pdfProblem } from '@/components/upload-document'
import { equipmentNotice, locationLabel } from '@/lib/domain/laboratories'
import { addDays, dayParts, formatLongDate, formatShortDate, isoWeekday, MAX_DAYS_AHEAD, RESERVATION_TYPES, SLOT_STATUS_LABEL, slotLabel, slotStarted, stripStart, TYPE_LABEL } from '@/lib/domain/labels'
import { capacityError } from '@/lib/validation/reservation'
import { SLOT_STYLE, SLOT_TEXT_STYLE } from '@/components/ui'
import type { AvailabilityCell, CulturalBlock, Lab, TimeSlot } from '@/types'

type Props = { labs: Lab[]; slots: TimeSlot[]; cultural: CulturalBlock[]; today: string; initial: { labId: string; date: string; slotId: number | null } }

export function ReservationForm({ labs, slots, cultural, today, initial }: Props) {
  const [labId, setLabId] = useState(initial.labId)
  const [date, setDate] = useState(initial.date)
  const [slotId, setSlotId] = useState<number | null>(initial.slotId)
  const [type, setType] = useState('')
  const [attendees, setAttendees] = useState('')
  const [reason, setReason] = useState('')
  const [availability, setAvailability] = useState<{ date: string; cells: AvailabilityCell[]; error?: string } | null>(null)
  const [availabilityAttempt, setAvailabilityAttempt] = useState(0)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [done, setDone] = useState<{ id: string; code: string; status: string; documentError?: string } | null>(null)
  const [file, setFile] = useState<File | null>(null)
  // Coming from a free block, the place and time are already chosen: only the details are missing.
  const [picking, setPicking] = useState(!(initial.labId && initial.slotId))
  const [pending, start] = useTransition()

  const clear = (k: string) => setErrors((e) => { if (!e[k]) return e; const { [k]: _, ...rest } = e; return rest })
  const lab = labs.find((l) => l.id === labId)
  const slot = slots.find((s) => s.id === slotId)

  useEffect(() => {
    let cancelled = false
    fetchAvailabilityAction(date)
      .then((cells) => { if (!cancelled) setAvailability({ date, cells }) })
      .catch(() => { if (!cancelled) setAvailability({ date, cells: [], error: 'No pudimos consultar la disponibilidad. Comprueba tu conexión.' }) })
    return () => { cancelled = true }
  }, [date, availabilityAttempt])

  const availabilityLoading = availability?.date !== date
  const availabilityError = !availabilityLoading ? availability?.error : undefined
  const cells = !availabilityLoading && !availabilityError ? availability?.cells ?? [] : []
  const cellFor = (id: number) => cells.find((c) => c.lab_id === labId && c.slot_id === id)
  const selected = slotId ? cellFor(slotId) : undefined
  const blocked = selected && (selected.status === 'class' || selected.status === 'unavailable' || selected.status === 'reserved')
  const days = useMemo(() => { const start = stripStart(date, today); return Array.from({ length: 14 }, (_, i) => addDays(start, i)) }, [date, today])
  const culturalFor = (id: number) => cultural.find((c) => c.weekday === isoWeekday(date) && c.slot_id === id)
  const block = slotId ? culturalFor(slotId) : undefined
  const typeAllowed = (t: string) => !block || (t !== 'class_recovery' && t !== 'exam')
  const liveCapacityError = lab && attendees ? capacityError(Number(attendees), lab.capacity) : null

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setServerError(null)
    const next: Record<string, string> = {}
    if (!labId) next.labId = 'Selecciona un laboratorio'
    if (!slotId) next.slotId = 'Selecciona un horario'
    if (!type) next.type = 'Selecciona el tipo de reserva'
    if (!attendees || Number(attendees) < 1) next.attendees = 'Indica el número de asistentes'
    else if (liveCapacityError) next.attendees = liveCapacityError
    if (!reason.trim()) next.reason = 'Describe el motivo de la solicitud'
    if (block && type && !typeAllowed(type)) next.type = `En «${block.label}» no se permiten clases ni exámenes`
    if (block && !file) next.file = 'Adjunta el documento de autorización'
    if (blocked) next.slotId = 'El horario seleccionado no está disponible'
    if (slotId && (availabilityLoading || availabilityError)) next.slotId = 'Espera a que se confirme la disponibilidad'
    setErrors(next)
    if (Object.keys(next).length) { if (next.labId || next.slotId) setPicking(true); return }
    start(async () => {
      const res = await createRequestAction({ labId, date, slotId, type, attendees: Number(attendees), reason })
      if (res.ok) {
        const created = res.data!
        let documentError: string | undefined
        if (file) {
          const form = new FormData(); form.set('file', file)
          const sent = await attachDocumentAction(created.id, form).catch(() => null)
          if (!sent?.ok) documentError = sent?.error ?? 'No pudimos subir el documento.'
        }
        setDone({ ...created, documentError })
      } else { setServerError(res.error); setErrors(res.fieldErrors ?? {}); setAvailability(null); setAvailabilityAttempt((n) => n + 1) }
    })
  }

  if (done) {
    return (
      <div className="panel m-4 space-y-3 p-6 text-center" role="status" data-testid="request-success">
        <CheckCircle2 className="mx-auto text-green-700" size={40} aria-hidden="true" />
        <h2 className="text-xl font-bold">Solicitud enviada</h2>
        <p className="text-sm">Tu código es <b data-testid="request-code">{done.code}</b>. Queda <b data-testid="request-status">Pendiente</b> hasta que LABFIS la revise; te avisaremos aquí.</p>
        {done.documentError && <p role="alert" className="rounded-lg bg-orange-50 p-3 text-sm text-orange-900">La solicitud se guardó, pero el documento no: {done.documentError} Adjúntalo desde el detalle.</p>}
        <div className="flex flex-wrap justify-center gap-2 pt-2"><Link href="/availability" className="btn btn-plain">Volver a disponibilidad</Link><Link href={`/my-requests/${done.id}`} className="btn btn-primary">Ver mi solicitud</Link></div>
      </div>
    )
  }
  const err = (k: string) => errors[k] && <p role="alert" className="mt-1 text-xs text-red-700">{errors[k]}</p>
  const notice = lab ? equipmentNotice(lab) : null

  return (
    <form onSubmit={submit} noValidate className="space-y-4 p-4">
      <div className="reservation-details space-y-4 panel p-4">
        {!picking && lab && slot ? <div className="reservation-full-row flex items-start justify-between gap-3 border-b border-gray-200 pb-4"><div><h2 className="text-lg font-bold">{lab.name}</h2><p>{formatLongDate(date)}, {slotLabel(slot)}</p><p className="text-sm text-gray-600">{locationLabel(lab)}</p></div><button type="button" className="btn btn-plain btn-sm" onClick={() => setPicking(true)}>Cambiar</button></div>
          : <h2 className="reservation-full-row font-semibold">Dónde y cuándo</h2>}
        {picking && <>

        <label className="reservation-full-row block text-[0.8125rem] font-medium text-gray-700">Laboratorio *
          <select value={labId} onChange={(e) => { setLabId(e.target.value); setSlotId(null); clear('labId'); clear('slotId') }} aria-label="Laboratorio" className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900">
            <option value="">Selecciona un laboratorio</option>
            {labs.map((l) => <option key={l.id} value={l.id}>{l.name} · {l.capacity} pers.</option>)}
          </select>
          {lab && <span className="mt-1 block text-gray-500">{locationLabel(lab)}{notice && ` · ${notice.tone === 'ok' ? 'No necesitas traer equipo' : notice.tone === 'warning' ? 'Puede requerir laptop' : 'Equipos sin información'}`}</span>}
          {err('labId')}
        </label>

        <div className="reservation-full-row">
          <div className="flex items-end justify-between gap-3"><p className="field">Fecha *</p><label className="field">Otra fecha<input type="date" min={today} max={addDays(today, MAX_DAYS_AHEAD)} value={date} onChange={(e) => { const v = e.target.value; if (v >= today && v <= addDays(today, MAX_DAYS_AHEAD)) { setDate(v); setSlotId(null) } }} className="input !w-38" /></label></div>
          <div className="reservation-date-strip mt-1 flex gap-2 overflow-x-auto pb-1">
            {days.map((d) => { const p = dayParts(d); const a = d === date
              return <button type="button" key={d} onClick={() => { setDate(d); setSlotId(null) }} aria-pressed={a} data-testid={`pick-date-${d}`}
                className={`flex w-12 shrink-0 flex-col items-center rounded-xl border py-1.5 ${a ? 'border-brand bg-brand text-white' : 'border-gray-200'}`}><span className="text-[10px] opacity-70">{p.weekday.toLowerCase()}</span><span className="text-lg font-bold leading-tight">{p.day}</span><span className="text-[10px] opacity-70">{d === today ? 'hoy' : p.month}</span></button> })}
          </div>
        </div>

        <div className="reservation-full-row">
          <p className="text-[0.8125rem] font-medium text-gray-700">Horario *</p>
          <div className="mt-1 grid grid-cols-2 gap-2 md:grid-cols-4">
            {slots.map((s) => {
              const c = labId ? cellFor(s.id) : undefined
              const status = c?.status ?? 'free'
              const disabled = !labId || availabilityLoading || !!availabilityError || status === 'class' || status === 'unavailable' || slotStarted(date, s.end_time)
              const sel = slotId === s.id
              return (
                <button type="button" key={s.id} disabled={disabled} onClick={() => { setSlotId(s.id); clear('slotId') }} aria-pressed={sel} data-testid={`pick-slot-${s.id}`} data-status={availabilityLoading ? 'loading' : availabilityError ? 'unknown' : status}
                  className={`rounded-lg border px-2 py-2 text-center text-sm font-medium ${SLOT_STYLE[status]} ${sel ? 'ring-2 ring-brand' : ''} ${disabled ? 'cursor-not-allowed' : ''}`}>
                  {slotLabel(s).replace(/ /g, '')}<span className={`block text-[11px] ${availabilityLoading || availabilityError ? 'text-gray-500' : SLOT_TEXT_STYLE[status]}`}>{availabilityLoading ? 'Consultando…' : availabilityError ? 'Sin verificar' : labId ? SLOT_STATUS_LABEL[status] : '—'}</span>
                </button>
              )
            })}
          </div>
          {err('slotId')}
          {availabilityError && <div role="alert" className="mt-2 text-sm text-red-700"><p>{availabilityError}</p><button type="button" className="mt-1 min-h-10 font-semibold underline" onClick={() => { setAvailability(null); setAvailabilityAttempt((n) => n + 1) }}>Reintentar disponibilidad</button></div>}
        </div>

        </>}
        {lab && slot && selected && !blocked && (
          <div className="reservation-full-row flex gap-2 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-900" data-testid="availability-ok"><CheckCircle2 size={18} className="shrink-0" /><div><b>Laboratorio disponible</b><br />{lab.name} está libre el {formatShortDate(date)} de {slotLabel(slot)}.</div></div>
        )}
        {lab && slot && blocked && (
          <div role="alert" className="reservation-full-row flex gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800" data-testid="availability-blocked"><XCircle size={18} className="shrink-0" /><div><b>No disponible</b><br />{selected?.reserved_code ? `Ya existe una reserva confirmada (${selected.reserved_code}) para ese laboratorio y horario.` : 'El laboratorio tiene clase u otra restricción en ese horario.'}</div></div>
        )}

        <div>
          <p className="text-[0.8125rem] font-medium text-gray-700">Tipo de reserva *</p>
          <div className="mt-1 flex flex-wrap gap-2">
            {RESERVATION_TYPES.map((t) => <button type="button" key={t} aria-pressed={type === t} disabled={!typeAllowed(t)} onClick={() => { setType(t); clear('type') }} className="chip disabled:opacity-50">{TYPE_LABEL[t]}</button>)}
          </div>
          {block && <p className="field-hint">Es la hora de «{block.label}»: no se permiten clases ni exámenes, y otro evento necesita autorización escrita.</p>}
          {err('type')}
        </div>

        <label className="block text-[0.8125rem] font-medium text-gray-700">Número de asistentes *{lab && <span> (máx. {lab.capacity})</span>}
          <input type="number" inputMode="numeric" min={1} value={attendees} onChange={(e) => { setAttendees(e.target.value); clear('attendees') }} aria-label="Número de asistentes" className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900" />
          {liveCapacityError ? <p role="alert" className="mt-1 text-xs text-red-700">{liveCapacityError}</p> : err('attendees')}
        </label>

        <label className="reservation-full-row block text-[0.8125rem] font-medium text-gray-700">Motivo de la solicitud *
          <textarea value={reason} onChange={(e) => { setReason(e.target.value); clear('reason') }} rows={3} maxLength={500} aria-label="Motivo de la solicitud" className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900" />
          {err('reason')}
        </label>
        <div className="reservation-full-row">
          <p className="field">Documento de respaldo {block ? '*' : '(opcional)'}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <label className="btn btn-plain cursor-pointer focus-within:ring-2 focus-within:ring-brand"><FileUp size={18} aria-hidden="true" />{file ? 'Cambiar PDF' : 'Adjuntar PDF'}
              <input type="file" accept="application/pdf,.pdf" className="sr-only" aria-label="Documento de respaldo" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; const problem = pdfProblem(f); if (problem) setErrors((x) => ({ ...x, file: problem })); else { setFile(f); clear('file') } }} /></label>
            {file && <span className="tag !pr-0">{file.name}<button type="button" aria-label={`Quitar ${file.name}`} onClick={() => setFile(null)} className="inline-flex h-8 w-8 items-center justify-center"><X size={14} aria-hidden="true" /></button></span>}
          </div>
          <p className="field-hint">Oficio de Quipux, carta de un club o permiso del subdecanato. PDF de hasta 5 MB.</p>
          {err('file')}
        </div>
      </div>
      {serverError && <p role="alert" data-testid="server-error" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{serverError}</p>}
      <button type="submit" disabled={pending || !!blocked || !!availabilityError} aria-busy={pending} className="btn btn-primary w-full">{pending ? 'Enviando…' : 'Enviar solicitud'}</button>
    </form>
  )
}
