import { useState } from 'react'
import { AlertTriangle, Trash2 } from 'lucide-react'
import { addWeeksISO, localTodayISO } from '../lib/date'
import { generateTempPassword } from './ManualAccountModal'
import type { Client, Membership } from '../types'
import { Button, Field, FormActions, Modal } from './ui'

export type AutoRoutineChoice = {
  enabled: boolean
  daysPerWeek: number
  equipment: 'gym' | 'dumbbells' | 'bodyweight'
  createAccountNow?: boolean
  tempPassword?: string
}

export function ClientFormModal({
  client,
  onClose,
  onSave,
  onRequestDelete,
}: {
  client: Client | null
  onClose: () => void
  onSave: (value: Client, autoRoutine?: AutoRoutineChoice) => Promise<void>
  onRequestDelete?: (client: Client) => void
}) {
  const [form, setForm] = useState<Client>(client ?? {
    id: '',
    name: '',
    email: '',
    phone: '',
    goal: 'Ganar fuerza',
    level: 'Principiante',
    startDate: localTodayISO(),
    notes: '',
    status: 'active',
    membership: 'premium',
    membershipStatus: 'active',
  })
  const [autoRoutine, setAutoRoutine] = useState<AutoRoutineChoice>(() => ({
    enabled: !client,
    daysPerWeek: 3,
    equipment: 'gym',
    createAccountNow: false,
    tempPassword: generateTempPassword(),
  }))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const update = (key: keyof Client, value: string) => setForm((current) => ({ ...current, [key]: value }))

  const handleMembershipChange = (nextMembership: Membership) => {
    setForm((current) => ({ ...current, membership: nextMembership }))
    if (!client) {
      setAutoRoutine((prev) => ({ ...prev, enabled: nextMembership !== 'basica' }))
    }
  }

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setSaving(true)
    try {
      await onSave(form, !client ? autoRoutine : undefined)
      onClose()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo guardar el cliente.')
    } finally {
      setSaving(false)
    }
  }

  return <Modal title={client ? 'Editar cliente' : 'Añadir cliente'} description="Conoce a la persona para crear un plan que le funcione." onClose={onClose}>
    <form className="stack-form modal-form" onSubmit={submit}>
      <Field label="Nombre completo"><input required minLength={2} autoFocus value={form.name} onChange={(event) => update('name', event.target.value)} placeholder="Ej. Alex García" /></Field>
      <div className="form-grid">
        <Field label="Correo electrónico (opcional)" hint={client?.hasAccount ? 'El correo de una cuenta vinculada no se puede cambiar aquí.' : 'Necesario solo si vas a crearle acceso a la app.'}><input type="email" required={Boolean(client?.hasAccount)} readOnly={client?.hasAccount} value={form.email} onChange={(event) => update('email', event.target.value)} placeholder="alex@correo.com" /></Field>
        <Field label="Teléfono"><input type="tel" value={form.phone} onChange={(event) => update('phone', event.target.value)} placeholder="+52 55 0000 0000" /></Field>
      </div>
      <div className="form-grid">
        <Field label="Objetivo"><select value={form.goal} onChange={(event) => update('goal', event.target.value)}>{['Ganar fuerza', 'Hipertrofia', 'Pérdida de grasa', 'Mejorar resistencia', 'Salud y bienestar', 'Movilidad'].map((value) => <option key={value}>{value}</option>)}</select></Field>
        <Field label="Nivel"><select value={form.level} onChange={(event) => update('level', event.target.value)}>{['Principiante', 'Intermedio', 'Avanzado'].map((value) => <option key={value}>{value}</option>)}</select></Field>
      </div>
      <div className="form-grid">
        <Field label="Fecha de inicio"><input type="date" required value={form.startDate} onChange={(event) => update('startDate', event.target.value)} /></Field>
        {client && <Field label="Estado"><select value={form.status} onChange={(event) => update('status', event.target.value as Client['status'])}><option value="active">Activo</option><option value="inactive">En pausa</option></select></Field>}
      </div>
      <div className="form-grid">
        <Field label="Mensualidad"><select value={form.membership} onChange={(event) => handleMembershipChange(event.target.value as Membership)}><option value="basica">Básica · solo rutinas básicas</option><option value="premium">Premium · rutina personalizada</option><option value="premium_plus">Premium Plus · mensual con coach</option></select></Field>
        <Field label="Estado de la membresía"><select value={form.membershipStatus} onChange={(event) => update('membershipStatus', event.target.value)}><option value="active">Activa</option><option value="pending">Pendiente</option><option value="expired">Vencida</option><option value="suspended">Suspendida</option></select></Field>
      </div>
      <Field label="Notas / lesiones / preferencias"><textarea rows={2} value={form.notes} onChange={(event) => update('notes', event.target.value)} placeholder="Ej. molestia en rodilla o lumbar, tiempo disponible..." /></Field>
      {!client && form.email.trim() !== '' && (
        <div className="auto-routine-box">
          <label className="checkbox-row">
            <input type="checkbox" checked={Boolean(autoRoutine.createAccountNow)} onChange={(event) => setAutoRoutine((prev) => ({ ...prev, createAccountNow: event.target.checked }))} />
            <div>
              <strong>Crear acceso con contraseña temporal ahora</strong>
              <span>El cliente deberá cambiarla obligatoriamente en su primer inicio de sesión.</span>
            </div>
          </label>
          {autoRoutine.createAccountNow && (
            <Field label="Contraseña temporal inicial (mín. 12 caracteres)" hint="Guárdala o cópiala para entregársela al cliente.">
              <input type="text" minLength={12} maxLength={72} required value={autoRoutine.tempPassword ?? ''} onChange={(event) => setAutoRoutine((prev) => ({ ...prev, tempPassword: event.target.value }))} />
            </Field>
          )}
        </div>
      )}
      {!client && form.membership !== 'basica' && (
        <div className="auto-routine-box">
          <label className="checkbox-row">
            <input type="checkbox" checked={autoRoutine.enabled} onChange={(event) => setAutoRoutine((prev) => ({ ...prev, enabled: event.target.checked }))} />
            <div>
              <strong>Autogenerar y asignar rutina personalizada</strong>
              <span>Se arma al instante según su objetivo, nivel, equipo y notas.</span>
            </div>
          </label>
          {autoRoutine.enabled && (
            <div className="form-grid auto-routine-options">
              <Field label="Días por semana">
                <select value={autoRoutine.daysPerWeek} onChange={(event) => setAutoRoutine((prev) => ({ ...prev, daysPerWeek: Number(event.target.value) }))}>
                  <option value={2}>2 días · Cuerpo completo</option>
                  <option value={3}>3 días · Recomendado</option>
                  <option value={4}>4 días · Torso / Pierna</option>
                  <option value={5}>5 días · Push / Pull / Legs +</option>
                </select>
              </Field>
              <Field label="Equipo disponible">
                <select value={autoRoutine.equipment} onChange={(event) => setAutoRoutine((prev) => ({ ...prev, equipment: event.target.value as AutoRoutineChoice['equipment'] }))}>
                  <option value="gym">Gimnasio completo</option>
                  <option value="dumbbells">Solo mancuernas / banco</option>
                  <option value="bodyweight">Peso corporal / en casa</option>
                </select>
              </Field>
            </div>
          )}
        </div>
      )}
      {error && <div className="inline-error" role="alert">{error}</div>}
      <div className="form-actions form-actions-split">
        {client && onRequestDelete ? (
          <Button type="button" variant="danger" disabled={saving} onClick={() => { onClose(); onRequestDelete(client) }}>
            <Trash2 size={15} /> Eliminar usuario
          </Button>
        ) : <span />}
        <div className="form-actions-right">
          <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button type="submit" disabled={saving}>{saving ? 'Guardando…' : client ? 'Guardar cambios' : 'Añadir cliente'}</Button>
        </div>
      </div>
    </form>
  </Modal>
}

export function DeleteClientModal({
  client,
  onClose,
  onConfirm,
}: {
  client: Client
  onClose: () => void
  onConfirm: (client: Client) => Promise<void>
}) {
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  const handleConfirm = async () => {
    setDeleting(true)
    setError('')
    try {
      await onConfirm(client)
      onClose()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo eliminar el usuario.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Modal title="¿Eliminar este usuario?" description={`Acción permanente sobre ${client.name}`} onClose={onClose}>
      <div className="stack-form modal-form">
        <div className="danger-warning-box" role="alert">
          <span className="danger-warning-icon"><AlertTriangle size={22} /></span>
          <div>
            <strong>Esta acción no se puede deshacer</strong>
            <p>Se eliminarán de forma definitiva:</p>
            <ul>
              <li>El perfil y membresía de <strong>{client.name}</strong></li>
              <li>Todas sus rutinas asignadas e historial de entrenamientos</li>
              {client.hasAccount && <li>Su cuenta de acceso e inicio de sesión ({client.email})</li>}
            </ul>
          </div>
        </div>
        <p className="field-hint">
          Si solo deseas bloquear su acceso temporalmente sin borrar su historial, cancela y cambia el estado de su membresía a <strong>Suspendida</strong> o <strong>Vencida</strong>.
        </p>
        {error && <div className="inline-error" role="alert">{error}</div>}
        <div className="form-actions">
          <Button type="button" variant="ghost" onClick={onClose} disabled={deleting}>Cancelar</Button>
          <Button type="button" variant="danger" onClick={() => void handleConfirm()} disabled={deleting}>
            <Trash2 size={15} /> {deleting ? 'Eliminando…' : 'Sí, eliminar permanentemente'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

export function AssignmentModal({
  client,
  clients = [],
  initialRoutineId = '',
  routines,
  onClose,
  onSave,
}: {
  client?: Client
  clients?: Client[]
  initialRoutineId?: string
  routines: { id: string; name: string; durationWeeks: number; archived: boolean }[]
  onClose: () => void
  onSave: (clientId: string, routineId: string, startDate: string, endDate: string) => Promise<void>
}) {
  const availableRoutines = routines.filter((routine) => !routine.archived)
  const defaultRoutineId = initialRoutineId || availableRoutines[0]?.id || ''
  const defaultRoutine = availableRoutines.find((routine) => routine.id === defaultRoutineId)
  const initialStart = localTodayISO()
  const [clientId, setClientId] = useState(client?.id ?? clients.find((item) => item.status === 'active')?.id ?? '')
  const [routineId, setRoutineId] = useState(defaultRoutineId)
  const [startDate, setStartDate] = useState(initialStart)
  const [endDate, setEndDate] = useState(() => defaultRoutine ? addWeeksISO(initialStart, defaultRoutine.durationWeeks) : '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const selected = availableRoutines.find((routine) => routine.id === routineId)

  const handleRoutineChange = (nextRoutineId: string) => {
    setRoutineId(nextRoutineId)
    const nextRoutine = availableRoutines.find((item) => item.id === nextRoutineId)
    if (nextRoutine && startDate) setEndDate(addWeeksISO(startDate, nextRoutine.durationWeeks))
  }

  const handleStartDateChange = (nextStart: string) => {
    setStartDate(nextStart)
    if (selected && nextStart) setEndDate(addWeeksISO(nextStart, selected.durationWeeks))
  }

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selected || !clientId || !endDate || endDate < startDate) {
      setError('Elige una rutina y una fecha final posterior al inicio.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await onSave(clientId, routineId, startDate, endDate)
      onClose()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo asignar la rutina.')
    } finally {
      setSaving(false)
    }
  }

  return <Modal title="Asignar una rutina" description={`Crea el plan de entrenamiento${client ? ` de ${client.name}` : ' para un cliente'}.`} onClose={onClose}>
    {availableRoutines.length && (client || clients.some((item) => item.status === 'active')) ? <form className="stack-form modal-form" onSubmit={submit}>
      {!client && <Field label="Cliente"><select required value={clientId} onChange={(event) => setClientId(event.target.value)}>{clients.filter((item) => item.status === 'active').map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></Field>}
      <Field label="Rutina"><select required value={routineId} onChange={(event) => handleRoutineChange(event.target.value)}>{availableRoutines.map((routine) => <option value={routine.id} key={routine.id}>{routine.name} · {routine.durationWeeks} semanas</option>)}</select></Field>
      <div className="form-grid">
        <Field label="Fecha de inicio"><input type="date" required value={startDate} onChange={(event) => handleStartDateChange(event.target.value)} /></Field>
        <Field label="Fecha de finalización" hint={selected ? `Calculada automáticamente (${selected.durationWeeks} semanas)` : undefined}><input type="date" required min={startDate} value={endDate} onChange={(event) => setEndDate(event.target.value)} /></Field>
      </div>
      <div className="assignment-note"><span>✦</span> Al asignar un nuevo plan, el anterior quedará en el historial.</div>
      {error && <div className="inline-error">{error}</div>}
      <FormActions onCancel={onClose} submitText={saving ? 'Asignando…' : 'Asignar rutina'} />
    </form> : <div className="empty-state compact-empty"><h3>No hay rutinas disponibles</h3><p>Crea o carga una rutina antes de asignarla a un cliente.</p><Button variant="ghost" onClick={onClose}>Entendido</Button></div>}
  </Modal>
}
