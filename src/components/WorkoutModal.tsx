import { useState } from 'react'
import { CalendarDays, CheckCircle2, Clock3, Dumbbell, MessageSquare, Minus, Plus, Timer } from 'lucide-react'
import type { RoutineDay, WorkoutEntry, WorkoutLog, WorkoutSetEntry } from '../types'
import { resolveExerciseMedia } from '../lib/exerciseMedia'
import { Button, Field, FormActions, Modal } from './ui'

export function WorkoutModal({
  day,
  onClose,
  onSave,
}: {
  day: RoutineDay
  onClose: () => void
  onSave: (comments: string, entries: WorkoutEntry[]) => Promise<void>
}) {
  const [setMap, setSetMap] = useState<WorkoutSetEntry[][]>(() => day.exercises.map((move) => {
    const defaultWeight = move.suggestedLoad.match(/\d+(?:[.,]\d+)?/)?.[0] ?? ''
    const defaultReps = move.reps.match(/\d+/)?.[0] ?? ''
    const totalSets = Math.max(1, Math.min(12, move.sets || 3))
    return Array.from({ length: totalSets }, (_, index) => ({
      setNumber: index + 1,
      weight: defaultWeight,
      reps: defaultReps,
    }))
  }))
  const [comments, setComments] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const updateSet = (moveIndex: number, setIndex: number, patch: Partial<WorkoutSetEntry>) => {
    setSetMap((current) => current.map((sets, idx) =>
      idx === moveIndex ? sets.map((item, sIdx) => sIdx === setIndex ? { ...item, ...patch } : item) : sets,
    ))
  }

  const addSetRow = (moveIndex: number) => {
    setSetMap((current) => current.map((sets, idx) => {
      if (idx !== moveIndex || sets.length >= 20) return sets
      const last = sets[sets.length - 1]
      return [...sets, { setNumber: sets.length + 1, weight: last?.weight ?? '', reps: last?.reps ?? '' }]
    }))
  }

  const removeSetRow = (moveIndex: number) => {
    setSetMap((current) => current.map((sets, idx) =>
      idx === moveIndex && sets.length > 1 ? sets.slice(0, -1) : sets,
    ))
  }

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    for (const sets of setMap) {
      const invalid = sets.some((item) => {
        const weight = item.weight.trim().replace(',', '.')
        const reps = item.reps.trim()
        return (weight !== '' && (!Number.isFinite(Number(weight)) || Number(weight) < 0))
          || !/^\d+$/.test(reps)
          || Number(reps) < 1
      })
      if (invalid) {
        setError('Revisa los datos: el peso debe ser un número no negativo y las repeticiones un entero mayor que cero en cada serie.')
        return
      }
    }

    setSaving(true)
    setError('')
    try {
      const normalizedEntries: WorkoutEntry[] = day.exercises.map((move, index) => {
        const normalizedSets: WorkoutSetEntry[] = setMap[index].map((item, sIdx) => ({
          setNumber: sIdx + 1,
          weight: item.weight.trim().replace(',', '.'),
          reps: item.reps.trim(),
        }))
        const weights = normalizedSets.map((s) => Number(s.weight)).filter((n) => Number.isFinite(n) && n > 0)
        const maxWeight = weights.length ? String(Math.max(...weights)) : ''
        const repsSummary = normalizedSets.map((s) => s.reps).join('/')
        return {
          exerciseId: move.id,
          exerciseName: move.name,
          muscleGroup: move.muscleGroup,
          equipment: move.equipment,
          weight: maxWeight,
          reps: repsSummary,
          sets: normalizedSets,
        }
      })
      await onSave(comments, normalizedEntries)
      onClose()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo registrar la sesión.')
    } finally {
      setSaving(false)
    }
  }

  return <Modal title="Registrar entrenamiento" description={`${day.title} · ${day.focus || 'Tu entrenamiento de hoy'}`} onClose={onClose} wide>
    <form className="workout-form" onSubmit={submit}>
      <div className="workout-welcome"><span><CheckCircle2 size={18} /></span><div><strong>Ya hiciste lo más difícil: empezar.</strong><p>Registra peso y repeticiones serie por serie.</p></div></div>
      <div className="workout-exercises">{day.exercises.map((move, moveIndex) => {
        const sets = setMap[moveIndex] ?? []
        const gifSrc = resolveExerciseMedia(move.mediaUrl, move.name, move.muscleGroup)
        return <article className="workout-exercise" key={move.id}>
          <div className="workout-exercise-head">
            <img className="workout-gif-thumb" src={gifSrc} alt={`GIF de ${move.name}`} loading="lazy" />
            <span className="workout-index">{String(moveIndex + 1).padStart(2, '0')}</span>
            <div><strong>{move.name}</strong><span>Meta: {move.sets} series · {move.reps} reps</span></div>
            <span className="workout-muscle">{move.muscleGroup}</span>
          </div>
          <div className="workout-exercise-note">
            <span><Dumbbell size={13} /> {move.equipment || 'Peso corporal'}</span>
            <span><Dumbbell size={13} /> Sugerido: {move.suggestedLoad || 'A elección'}</span>
            <span><Timer size={13} /> Descansa {move.restSeconds} s</span>
            <span><Clock3 size={13} /> Tempo {move.tempo || 'libre'}</span>
          </div>
          <div className="workout-sets-table">
            {sets.map((setItem, setIndex) => (
              <div className="workout-set-row" key={setItem.setNumber}>
                <span className="workout-set-badge">Serie {setIndex + 1}</span>
                <Field label={setIndex === 0 ? 'Peso (kg)' : ''}>
                  <input
                    inputMode="decimal"
                    aria-label={`Peso serie ${setIndex + 1} de ${move.name}`}
                    value={setItem.weight}
                    onChange={(event) => updateSet(moveIndex, setIndex, { weight: event.target.value })}
                    placeholder="Peso corporal / 0"
                  />
                </Field>
                <Field label={setIndex === 0 ? 'Repeticiones' : ''}>
                  <input
                    inputMode="numeric"
                    aria-label={`Repeticiones serie ${setIndex + 1} de ${move.name}`}
                    required
                    value={setItem.reps}
                    onChange={(event) => updateSet(moveIndex, setIndex, { reps: event.target.value })}
                    placeholder="Ej. 10"
                  />
                </Field>
              </div>
            ))}
            <div className="workout-set-actions">
              <button type="button" className="text-link" onClick={() => addSetRow(moveIndex)}><Plus size={12} /> Añadir serie</button>
              {sets.length > 1 && <button type="button" className="text-link muted-link" onClick={() => removeSetRow(moveIndex)}><Minus size={12} /> Quitar última</button>}
            </div>
          </div>
        </article>
      })}</div>
      <Field label="¿Cómo te sentiste?"><textarea rows={2} value={comments} onChange={(event) => setComments(event.target.value)} placeholder="Una nota para ti o para tu entrenador..." /></Field>
      {error && <div className="inline-error" role="alert">{error}</div>}
      <FormActions onCancel={onClose} disabled={saving} submitText={saving ? 'Registrando…' : 'Completar entrenamiento'} />
    </form>
  </Modal>
}

export function WorkoutLogDetailModal({
  log,
  clientName,
  onClose,
}: {
  log: WorkoutLog
  clientName?: string
  onClose: () => void
}) {
  const formattedDate = new Date(log.completedAt).toLocaleString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

  return (
    <Modal
      title={log.routineDayFocus || log.routineDayTitle || 'Detalle de entrenamiento'}
      description={`${clientName ? `${clientName} · ` : ''}${formattedDate}`}
      onClose={onClose}
      wide
    >
      <div className="stack-form">
        <div className="log-detail-summary">
          <span><CalendarDays size={14} /> {log.routineDayTitle || 'Sesión registrada'}</span>
          <span><Dumbbell size={14} /> {log.entries.length} ejercicios completados</span>
        </div>
        {log.entries.length ? (
          <div className="workout-exercises">
            {log.entries.map((entry, index) => (
              <article className="workout-exercise" key={`${entry.exerciseId}-${index}`}>
                <div className="workout-exercise-head">
                  <span className="workout-index">{String(index + 1).padStart(2, '0')}</span>
                  <div>
                    <strong>{entry.exerciseName || `Ejercicio ${index + 1}`}</strong>
                    <span>{entry.equipment || 'Peso libre / corporal'}</span>
                  </div>
                  {entry.muscleGroup && <span className="workout-muscle">{entry.muscleGroup}</span>}
                </div>
                {entry.sets?.length ? (
                  <div className="log-sets-pills">
                    {entry.sets.map((s) => (
                      <span className="log-set-pill" key={s.setNumber}>
                        <small>S{s.setNumber}</small>
                        <strong>{s.weight ? `${s.weight} kg` : 'Corporal'} × {s.reps}</strong>
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="log-sets-pills">
                    <span className="log-set-pill">
                      <strong>{entry.weight ? `${entry.weight} kg` : 'Peso corporal'} × {entry.reps} reps</strong>
                    </span>
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <p className="day-empty-note">No se guardaron series individuales en esta sesión.</p>
        )}
        {log.comments && (
          <div className="coach-note">
            <span><MessageSquare size={15} /></span>
            <div>
              <strong>Comentarios de la sesión</strong>
              <p>{log.comments}</p>
            </div>
          </div>
        )}
        <div className="form-actions">
          <Button type="button" variant="secondary" onClick={onClose}>Cerrar</Button>
        </div>
      </div>
    </Modal>
  )
}
