import { useMemo, useState } from 'react'
import { CalendarDays, Dumbbell, RefreshCw, ShieldAlert, Sparkles, UserCheck } from 'lucide-react'
import { addWeeksISO, localTodayISO } from '../lib/date'
import type { EquipmentTier, JointSensitivity } from '../lib/catalog'
import { detectSensitivitiesFromNotes, generatePersonalizedRoutine } from '../lib/routineGenerator'
import type { Client, Exercise, Routine } from '../types'
import { Button, Field, Modal } from './ui'

const GOALS = [
  'Ganar fuerza',
  'Hipertrofia',
  'Pérdida de grasa',
  'Mejorar resistencia',
  'Salud y bienestar',
  'Movilidad',
]

const JOINT_OPTIONS: { id: JointSensitivity; label: string }[] = [
  { id: 'rodilla', label: 'Cuidar rodillas' },
  { id: 'lumbar', label: 'Cuidar zona lumbar' },
  { id: 'hombro', label: 'Cuidar hombros' },
  { id: 'muneca', label: 'Cuidar muñecas' },
]

export function AutoRoutineModal({
  clients,
  initialClient,
  exercises,
  onClose,
  onSaveRoutine,
  onSaveAndAssign,
  onOpenInEditor,
}: {
  clients: Client[]
  initialClient?: Client | null
  exercises: Exercise[]
  onClose: () => void
  onSaveRoutine: (routine: Routine) => Promise<void>
  onSaveAndAssign: (routine: Routine, clientId: string, startDate: string, endDate: string) => Promise<void>
  onOpenInEditor: (routine: Routine) => void
}) {
  const activeClients = useMemo(() => clients.filter((c) => c.status === 'active'), [clients])
  const [selectedClientId, setSelectedClientId] = useState(initialClient?.id ?? '')
  const selectedClient = activeClients.find((c) => c.id === selectedClientId)
  const [goal, setGoal] = useState(initialClient?.goal || 'Hipertrofia')
  const [level, setLevel] = useState(initialClient?.level || 'Intermedio')
  const [daysPerWeek, setDaysPerWeek] = useState(initialClient?.level === 'Principiante' ? 3 : 4)
  const [equipment, setEquipment] = useState<EquipmentTier>('gym')
  const [sessionMinutes, setSessionMinutes] = useState<30 | 45 | 60>(45)
  const [notes, setNotes] = useState(initialClient?.notes ?? '')
  const [sensitivities, setSensitivities] = useState<JointSensitivity[]>(() =>
    detectSensitivitiesFromNotes(initialClient?.notes ?? ''),
  )
  const [variantSeed, setVariantSeed] = useState(0)
  const [startDate, setStartDate] = useState(localTodayISO())
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const handleSelectClient = (clientId: string) => {
    setSelectedClientId(clientId)
    const found = activeClients.find((c) => c.id === clientId)
    if (found) {
      if (found.goal) setGoal(found.goal)
      if (found.level) setLevel(found.level)
      setNotes(found.notes)
      setSensitivities(detectSensitivitiesFromNotes(found.notes))
      setDaysPerWeek(found.level === 'Principiante' ? 3 : 4)
    }
  }

  const toggleSensitivity = (joint: JointSensitivity) => {
    setSensitivities((current) =>
      current.includes(joint) ? current.filter((item) => item !== joint) : [...current, joint],
    )
  }

  const generated = useMemo(
    () =>
      generatePersonalizedRoutine({
        clientName: selectedClient?.name,
        goal,
        level,
        daysPerWeek,
        equipment,
        sessionMinutes,
        notes,
        sensitivities,
        variantSeed,
        existingExercises: exercises,
      }),
    [daysPerWeek, equipment, exercises, goal, level, notes, selectedClient?.name, sensitivities, sessionMinutes, variantSeed],
  )

  const endDate = addWeeksISO(startDate, generated.routine.durationWeeks)
  const totalExercises = generated.routine.days.reduce((sum, day) => sum + day.exercises.length, 0)

  const handlePrimarySave = async () => {
    setSaving(true)
    setError('')
    try {
      if (selectedClientId) {
        await onSaveAndAssign(generated.routine, selectedClientId, startDate, endDate)
      } else {
        await onSaveRoutine(generated.routine)
      }
      onClose()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo guardar la rutina autogenerada.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      title="Autogenerar rutina personalizada"
      description="Configura los parámetros o elige un cliente: el plan completo se construye automáticamente."
      onClose={onClose}
      wide
    >
      <div className="stack-form">
        <div className="form-grid">
          <Field label="Cliente (opcional)" hint="Si eliges un cliente, se rellenan sus datos y se asignará al guardar.">
            <select value={selectedClientId} onChange={(event) => handleSelectClient(event.target.value)}>
              <option value="">Sin asignar (solo guardar en biblioteca)</option>
              {activeClients.map((c) => (
                <option key={c.id} value={c.id}>{c.name} · {c.level} ({c.goal})</option>
              ))}
            </select>
          </Field>
          {selectedClientId ? (
            <Field label="Inicio de asignación" hint={`Finaliza automáticamente el ${endDate}`}>
              <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
            </Field>
          ) : (
            <Field label="Duración por sesión">
              <select value={sessionMinutes} onChange={(event) => setSessionMinutes(Number(event.target.value) as 30 | 45 | 60)}>
                <option value={30}>30 min · Express (4 ejercicios)</option>
                <option value={45}>45 min · Estándar (5 ejercicios)</option>
                <option value={60}>60 min · Completa (6 ejercicios)</option>
              </select>
            </Field>
          )}
        </div>

        <div className="form-grid four-col-grid">
          <Field label="Objetivo">
            <select value={goal} onChange={(event) => setGoal(event.target.value)}>
              {GOALS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </Field>
          <Field label="Nivel">
            <select value={level} onChange={(event) => setLevel(event.target.value)}>
              {['Principiante', 'Intermedio', 'Avanzado'].map((lvl) => <option key={lvl} value={lvl}>{lvl}</option>)}
            </select>
          </Field>
          <Field label="Días por semana">
            <select value={daysPerWeek} onChange={(event) => setDaysPerWeek(Number(event.target.value))}>
              <option value={2}>2 días / semana</option>
              <option value={3}>3 días / semana</option>
              <option value={4}>4 días / semana</option>
              <option value={5}>5 días / semana</option>
            </select>
          </Field>
          <Field label="Equipo disponible">
            <select value={equipment} onChange={(event) => setEquipment(event.target.value as EquipmentTier)}>
              <option value="gym">Gimnasio completo</option>
              <option value="dumbbells">Mancuernas y banco</option>
              <option value="bodyweight">Peso corporal (en casa)</option>
            </select>
          </Field>
        </div>

        <div className="joint-filter-box">
          <span className="field-label"><ShieldAlert size={13} /> Adaptaciones articulares o lesiones (filtra ejercicios automáticamente)</span>
          <div className="joint-pills">
            {JOINT_OPTIONS.map((item) => {
              const active = sensitivities.includes(item.id)
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`joint-pill ${active ? 'active' : ''}`}
                  onClick={() => toggleSensitivity(item.id)}
                >
                  {item.label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="generated-preview">
          <div className="generated-preview-head">
            <div>
              <span className="eyebrow"><Sparkles size={12} /> VISTA PREVIA INSTANTÁNEA</span>
              <h3>{generated.routine.name}</h3>
              <p>
                <CalendarDays size={13} /> {generated.routine.durationWeeks} semanas · <Dumbbell size={13} /> {generated.routine.days.length} días ({totalExercises} ejercicios)
                {generated.adaptations.length > 0 && ` · ${generated.adaptations.join(', ')}`}
              </p>
            </div>
            <Button type="button" variant="ghost" onClick={() => setVariantSeed((s) => s + 1)}>
              <RefreshCw size={14} /> Otra variante
            </Button>
          </div>
          <div className="generated-days-grid">
            {generated.routine.days.map((day) => (
              <article className="generated-day-card" key={day.id}>
                <header>
                  <span>{String(day.number).padStart(2, '0')}</span>
                  <div>
                    <strong>{day.title}</strong>
                    <small>{day.focus}</small>
                  </div>
                </header>
                <ul>
                  {day.exercises.map((move) => (
                    <li key={move.id}>
                      <span>{move.name}</span>
                      <strong>{move.sets}×{move.reps}</strong>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>

        {error && <div className="inline-error" role="alert">{error}</div>}

        <div className="form-actions">
          <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button
            type="button"
            variant="secondary"
            disabled={saving}
            onClick={() => {
              onClose()
              onOpenInEditor(generated.routine)
            }}
          >
            Editar antes de guardar
          </Button>
          <Button type="button" onClick={() => void handlePrimarySave()} disabled={saving}>
            {selectedClientId ? <><UserCheck size={15} /> {saving ? 'Asignando…' : 'Guardar y asignar'}</> : (saving ? 'Guardando…' : 'Guardar rutina')}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
