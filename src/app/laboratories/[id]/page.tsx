import { notFound } from 'next/navigation'
import { AppShell } from '@/components/app-shell'
import { Notice, SLOT_STYLE, SLOT_TEXT_STYLE } from '@/components/ui'
import { getViewer } from '@/lib/auth'
import { equipmentNotice, locationLabel, NO_INFO } from '@/lib/domain/laboratories'
import { createClient } from '@/lib/supabase/server'
import { getLab, getLabSchedule } from '@/services/labs'
import { closeEnded } from '@/lib/domain/availability'
import { WeekTimetable } from '@/components/week-timetable'
import Link from '@/components/navigation-link'
import { Code2, MapPin, Monitor, Presentation, Users, Wrench } from 'lucide-react'
import { getAvailability } from '@/services/availability'
import { listTimeSlots } from '@/services/labs'
import { isStaff, SLOT_STATUS_LABEL, slotLabel, slotShort, todayLocal } from '@/lib/domain/labels'

function Row({ label, icon, children, missing }: { label: string; icon: React.ReactNode; children: React.ReactNode; missing?: boolean }) {
  return (
    <div className="relative border-b border-gray-100 py-3 pl-8 last:border-0">
      <dt className="text-xs text-gray-600"><span className="absolute left-0 top-3.5 text-gray-500" aria-hidden="true">{icon}</span>{label}</dt>
      <dd className={`text-sm ${missing ? 'italic text-gray-600' : 'font-medium'}`} data-missing={missing ? 'true' : undefined}>{children}</dd>
    </div>
  )
}

export default async function LabDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getViewer()
  const { id } = await params
  const db = await createClient()
  const lab = await getLab(db, id)
  if (!lab) notFound()
  const notice = equipmentNotice(lab)
  // "Ocupado ahora" chip: current block in Ecuador time
  const [slots, cells, entries] = await Promise.all([listTimeSlots(db), getAvailability(db, todayLocal()), getLabSchedule(db, lab.id)])
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Guayaquil', hour: '2-digit', hour12: false }).format(new Date()))
  const current = slots.find((s) => hour >= Number(s.start_time.slice(0, 2)) && hour < Number(s.end_time.slice(0, 2)))
  const currentStatus = current ? cells.find((c) => c.lab_id === lab.id && c.slot_id === current.id)?.status : undefined
  const busyNow = currentStatus && currentStatus !== 'free'
  const list = (a: string[] | null) => (a && a.length ? a.join(', ') : null)
  const software = list(lab.software), extra = list(lab.extra_equipment)

  return (
    <AppShell user={user} title={lab.code} back="/laboratories">
      <section className="m-4 rounded-2xl bg-brand p-4 text-white">
        <span className="rounded-md bg-white/15 px-2 py-0.5 text-xs font-semibold">{lab.code}</span>
        <h2 className="mt-3 text-xl font-bold">{lab.name}</h2>
        <p className="text-sm opacity-80">{locationLabel(lab)}</p>
        {current && <span data-testid="now-chip" className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-medium text-gray-900"><span className={`h-2 w-2 rounded-full ${busyNow ? 'bg-red-500' : 'bg-green-500'}`} />{busyNow ? 'Ocupado ahora' : 'Libre ahora'} · {slotLabel(current).replace(/ /g, '')}</span>}
      </section>
      <div className="mx-4 mb-4 flex flex-wrap gap-2">
        {user?.role === 'professor' && <Link href={`/reservations/new?lab=${lab.id}`} className="btn btn-primary">Reservar este laboratorio</Link>}
        {isStaff(user?.role) && <><Link href={`/admin/reservations/new?lab=${lab.id}`} className="btn btn-primary">Asignar reserva</Link><Link href={`/admin/laboratories/${lab.id}`} className="btn btn-plain">Editar</Link></>}
        <Link href="/availability" className="btn btn-plain">Ver disponibilidad</Link>
      </div>
      <div className="mx-4"><Notice tone={notice.tone} title={notice.title}>{notice.body}</Notice></div>
      <h3 className="mx-4 mt-5 font-semibold">Características</h3>
      <dl className="detail-properties mx-4 mt-2 panel px-4">
        <Row label="Ubicación" icon={<MapPin size={16} />}>{locationLabel(lab)}</Row>
        <Row label="Capacidad" icon={<Users size={16} />}>{lab.capacity} personas</Row>
        <Row label="Computadoras" icon={<Monitor size={16} />} missing={lab.computers_count === null}>{lab.computers_count === null ? NO_INFO : lab.computers_count === 0 ? 'Sin computadoras fijas' : `${lab.computers_count} equipos de escritorio`}</Row>
        <Row label="Proyector" icon={<Presentation size={16} />} missing={lab.has_projector === null}>{lab.has_projector === null ? NO_INFO : lab.has_projector ? 'Disponible' : 'No disponible'}</Row>
        <Row label="Software instalado" icon={<Code2 size={16} />} missing={!software}>{software ?? NO_INFO}</Row>
        <Row label="Equipamiento adicional" icon={<Wrench size={16} />} missing={!extra}>{extra ?? NO_INFO}</Row>
      </dl>
      <h3 className="mx-4 mt-6 font-semibold">Hoy</h3>
      <ul className="mx-4 mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4" data-testid="today">{slots.map((s) => { const status = closeEnded(cells, slots, todayLocal()).find((c) => c.lab_id === lab.id && c.slot_id === s.id)?.status ?? 'free'
        return <li key={s.id} className={`rounded-lg border px-3 py-2 text-sm ${SLOT_STYLE[status]}`}><b className="block font-semibold tabular-nums">{slotShort(s)}</b><span className={SLOT_TEXT_STYLE[status]}>{SLOT_STATUS_LABEL[status]}</span></li> })}</ul>
      <div className="mx-4 mt-6 flex items-center justify-between gap-3"><h3 className="font-semibold">Clases de la semana</h3><Link href={`/horarios/${lab.code}`} className="py-2 text-sm font-semibold text-brand underline">Imprimir horario</Link></div>
      <div className="mx-4 mt-2"><WeekTimetable entries={entries} slots={slots} /></div>
    </AppShell>
  )
}
