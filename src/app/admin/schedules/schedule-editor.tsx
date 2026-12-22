'use client'
import { useMemo, useState } from 'react'
import { Plus, Search, Trash2 } from 'lucide-react'
import { deleteClassAction, saveClassAction } from '@/actions/management'
import { ActionButton } from '@/components/action-button'
import { ActionForm, CheckGroup, TextField } from '@/components/form'
import { Modal } from '@/components/modal'
import { slotShort, WEEKDAYS } from '@/lib/domain/labels'
import { byCell, careerTone, cellKey } from '@/lib/domain/schedule'
import type { Career, CulturalBlock, ScheduleEntry, Subject, TimeSlot } from '@/types'

type Data = { labId: string; slots: TimeSlot[]; entries: ScheduleEntry[]; careers: Career[]; subjects: Subject[]; cultural: CulturalBlock[] }
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Weekly calendar: pick a space, then the career, then the subject. */
export function ScheduleEditor(data: Data) {
  const [cell, setCell] = useState<{ weekday: number; slot: number } | null>(null)
  const { slots, entries, cultural } = data
  const cells = useMemo(() => byCell(entries), [entries])
  const days = [1, 2, 3, 4, 5, 6, 7].filter((d) => d < 7 || entries.some((e) => e.weekday === 7))
  return <>
    <div className="panel mx-4 mt-3 overflow-x-auto p-2" role="region" aria-label="Calendario semanal" tabIndex={0}>
      <table className="week">
        <thead><tr><th scope="col"><span className="sr-only">Hora</span></th>{days.map((d) => <th key={d} scope="col">{WEEKDAYS[d - 1]}</th>)}</tr></thead>
        <tbody>{slots.map((s) => <tr key={s.id}>
          <th scope="row">{slotShort(s)}</th>
          {days.map((d) => {
            const entry = cells.get(cellKey(d, s.id)), block = cultural.find((c) => c.weekday === d && c.slot_id === s.id)
            const at = `${WEEKDAYS[d - 1]} ${slotShort(s)}`
            return <td key={d}>{entry
              ? <button type="button" onClick={() => setCell({ weekday: d, slot: s.id })} aria-haspopup="dialog" aria-label={`Cambiar ${entry.subject_name}, ${at}`} className={`week-cell week-class ${careerTone(entry.career_code)}`}><b>{entry.subject_name}</b><span>{[entry.subject_code, entry.group_label].filter(Boolean).join(', ') || 'Sin código'}</span></button>
              : block ? <div className="week-cell week-cultural">{block.label}</div>
                : <button type="button" onClick={() => setCell({ weekday: d, slot: s.id })} aria-haspopup="dialog" aria-label={`Agregar clase, ${at}`} className="week-cell week-free"><Plus size={18} aria-hidden="true" /></button>}</td>
          })}
        </tr>)}</tbody>
      </table>
    </div>
    <CareerLegend careers={data.careers.filter((c) => entries.some((e) => e.career_code === c.code))} />
    {cell && <ClassDialog {...data} {...cell} entry={cells.get(cellKey(cell.weekday, cell.slot))} onClose={() => setCell(null)} />}
  </>
}
function CareerLegend({ careers }: { careers: Career[] }) {
  return careers.length ? <ul className="flex flex-wrap gap-x-4 gap-y-1 px-4 pt-3 text-sm" aria-label="Color de cada carrera">{careers.map((c) => <li key={c.id} className={`flex items-center gap-2 ${careerTone(c.code)}`}><span className="h-3 w-3 rounded-sm bg-(--tone)" aria-hidden="true" />{c.name}</li>)}</ul> : null
}

function ClassDialog({ labId, slots, entries, careers, subjects, cultural, weekday, slot, entry, onClose }: Data & { weekday: number; slot: number; entry?: ScheduleEntry; onClose: () => void }) {
  const current = subjects.find((s) => s.id === entry?.subject_id)
  const [careerId, setCareerId] = useState(current?.career_id ?? careers[0]?.id ?? '')
  const [subjectId, setSubjectId] = useState(current?.id ?? '')
  const [query, setQuery] = useState('')
  const q = plain(query.trim())
  const list = subjects.filter((s) => s.career_id === careerId && (!q || plain(`${s.code} ${s.name}`).includes(q)))
  const time = slotShort(slots.find((s) => s.id === slot)!)
  const options = slots.map((s) => {
    const other = entries.find((e) => e.weekday === weekday && e.slot_id === s.id)
    const block = cultural.find((c) => c.weekday === weekday && c.slot_id === s.id)
    return { value: String(s.id), label: slotShort(s), disabled: !!block, note: block?.label ?? (other && s.id !== slot ? `Reemplaza ${other.subject_name}` : undefined) }
  })
  return (
    <Modal title={`${entry ? 'Cambiar clase' : 'Agregar clase'}: ${WEEKDAYS[weekday - 1].toLowerCase()} ${time}`} onClose={onClose} wide>
      {entry && <div className={`mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg p-3 week-class ${careerTone(entry.career_code)}`}><p className="text-sm"><b>{entry.subject_name}</b><span className="block">{[entry.subject_code, entry.group_label].filter(Boolean).join(', ')}</span></p>
        <ActionButton action={async (v) => { const r = await deleteClassAction(v); if (r.ok) onClose(); return r }} values={{ lab_id: labId, weekday, slot_id: slot }} success="Clase quitada del horario" className="btn btn-danger-plain btn-sm"><Trash2 size={15} aria-hidden="true" />Quitar</ActionButton></div>}
      {careers.length === 0 ? <p className="text-sm">Primero registra una carrera y sus materias en «Carreras y materias».</p> : (
        <ActionForm action={saveClassAction} values={{ lab_id: labId, weekday, subject_id: subjectId, original: entry ? slot : undefined }} submit={entry ? 'Guardar cambios' : 'Agregar clase'} success="Horario actualizado">
          <div role="group" aria-label="Carrera" className="flex flex-wrap gap-2">{careers.map((c) => <button key={c.id} type="button" className="chip" aria-pressed={c.id === careerId} onClick={() => { setCareerId(c.id); setSubjectId('') }}>{c.name}</button>)}</div>
          <div>
            <label className="field" htmlFor="subject-search">Materia</label>
            <div className="relative"><Search size={16} className="absolute left-3 top-3.5 text-gray-500" aria-hidden="true" /><input id="subject-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Busca por nombre o código" className="input !pl-9" autoComplete="off" onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (list.length) setSubjectId(list[0].id) } }} /></div>
            <SubjectPicker list={list} value={subjectId} onChange={setSubjectId} />
          </div>
          <CheckGroup name="slots" legend="Horas de clase" options={options} selected={[String(slot)]} columns="sm:grid-cols-3" />
          <TextField name="group_label" label="Grupo o paralelo" defaultValue={entry?.group_label ?? ''} maxLength={20} placeholder="GR1SW" autoComplete="off" />
        </ActionForm>
      )}
    </Modal>
  )
}
function SubjectPicker({ list, value, onChange }: { list: Subject[]; value: string; onChange: (id: string) => void }) {
  if (!list.length) return <p className="mt-2 text-sm text-gray-600">Ninguna materia coincide. Agrégala en «Carreras y materias».</p>
  return (
    <div role="radiogroup" aria-label="Materias" className="mt-2 max-h-56 overflow-y-auto rounded-lg border border-gray-200">
      {list.map((s, i) => <div key={s.id}>
        {(i === 0 || list[i - 1].semester !== s.semester) && <p className="sticky top-0 bg-gray-50 px-3 py-1 text-xs font-semibold text-gray-600">{s.semester ? `Semestre ${s.semester}` : 'Sin semestre'}</p>}
        <label className={`flex min-h-10 cursor-pointer items-center gap-3 px-3 py-1.5 text-sm focus-within:bg-brand-soft ${value === s.id ? 'bg-brand-soft font-semibold' : 'hover:bg-gray-50'}`}>
          <input type="radio" name="subject_id" value={s.id} checked={value === s.id} onChange={() => onChange(s.id)} className="accent-brand" /><span className="flex-1">{s.name}</span><span className="tabular-nums text-gray-600">{s.code}</span>
        </label>
      </div>)}
    </div>
  )
}
