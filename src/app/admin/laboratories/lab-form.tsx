import { saveLabAction } from '@/actions/management'
import { ActionForm, CheckField, SelectField, TextArea, TextField } from '@/components/form'
import type { ManagedLab } from '@/types'

export function LabForm({ lab, nextCode }: { lab?: ManagedLab; nextCode?: string }) {
  return (
    <ActionForm action={saveLabAction} values={lab ? { id: lab.id } : undefined} submit={lab ? 'Guardar cambios' : 'Crear laboratorio'} success={lab ? 'Laboratorio actualizado' : 'Laboratorio creado'} redirectTo="/admin/laboratories">
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField name="name" label="Nombre" defaultValue={lab?.name} maxLength={80} className="sm:col-span-2" autoComplete="off" />
        <TextField name="code" label="Código" defaultValue={lab?.code ?? nextCode} maxLength={7} hint={lab ? 'Si lo cambias, vuelve a imprimir el QR.' : 'Identifica al laboratorio en el QR.'} autoComplete="off" />
        <TextField name="building" label="Edificio" defaultValue={lab?.building ?? 'Edificio 20 (FIS)'} maxLength={80} />
        <TextField name="floor" label="Piso" defaultValue={lab?.floor} maxLength={40} />
        <TextField name="room" label="Aula o sala" defaultValue={lab?.room} maxLength={40} />
        <TextField name="capacity" label="Capacidad" type="number" inputMode="numeric" min={1} max={500} defaultValue={lab?.capacity} />
        <TextField name="computers_count" label="Computadoras" type="number" inputMode="numeric" min={0} max={500} defaultValue={lab?.computers_count ?? ''} hint="Vacío si no lo sabes." />
        <SelectField name="has_projector" label="Proyector" defaultValue={lab?.has_projector == null ? '' : lab.has_projector ? 'yes' : 'no'}><option value="">Sin información</option><option value="yes">Sí</option><option value="no">No</option></SelectField>
      </div>
      <TextArea name="software" label="Software instalado" rows={2} defaultValue={lab?.software?.join(', ')} hint="Separa cada programa con una coma." />
      <TextArea name="extra_equipment" label="Equipamiento adicional" rows={2} defaultValue={lab?.extra_equipment?.join(', ')} hint="Separa cada equipo con una coma." />
      <TextArea name="notes" label="Notas internas" rows={2} maxLength={500} defaultValue={lab?.notes ?? ''} hint="Solo las ven gestores y administradores." />
      <CheckField name="is_visible" label="Visible para docentes y estudiantes" defaultChecked={lab?.is_visible ?? true} />
    </ActionForm>
  )
}
