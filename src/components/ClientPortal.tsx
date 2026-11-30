import { useMemo, useState } from 'react'
import { Activity, ArrowRight, Award, BookOpen, Check, CheckCircle2, ChevronRight, Clock3, Dumbbell, ExternalLink, Flame, History, Lock, Play, Sparkles, Target } from 'lucide-react'
import type { Assignment, Client, Routine, RoutineDay, RoutineExercise, WorkoutEntry, WorkoutLog } from '../types'
import { Avatar, Button, EmptyState, Modal } from './ui'
import { WorkoutLogDetailModal, WorkoutModal } from './WorkoutModal'
import { safeHttpUrl } from '../lib/url'
import { resolveExerciseMedia } from '../lib/exerciseMedia'
import { BASIC_ROUTINE_TEMPLATES, getRecommendedBasicRoutine } from '../lib/catalog'

export function ClientPortal({
  client,
  assignment,
  routine,
  logs,
  onComplete,
}: {
  client: Client | undefined
  assignment: Assignment | undefined
  routine: Routine | undefined
  logs: WorkoutLog[]
  onComplete: (day: RoutineDay, comments: string, entries: WorkoutEntry[], sourceRoutine: Routine, isBasicTemplate: boolean) => Promise<void>
}) {
  const isBasicPlan = client?.membership === 'basica'
  const isPremiumPlus = client?.membership === 'premium_plus'
  const hasAssignedRoutine = Boolean(!isBasicPlan && routine && assignment)
  const recommendedBasic = useMemo(
    () => getRecommendedBasicRoutine(client?.goal ?? '', client?.level ?? 'Principiante'),
    [client?.goal, client?.level],
  )
  const [portalMode, setPortalMode] = useState<'assigned' | 'basic'>('assigned')
  const [mobileSection, setMobileSection] = useState<'workout' | 'history' | 'progress'>('workout')
  const [selectedBasicId, setSelectedBasicId] = useState('')
  const [selectedDayId, setSelectedDayId] = useState('')
  const [showWorkout, setShowWorkout] = useState(false)
  const [selectedLog, setSelectedLog] = useState<WorkoutLog | null>(null)
  const [previewMove, setPreviewMove] = useState<RoutineExercise | null>(null)
  const [error, setError] = useState('')

  const showingBasic = isBasicPlan || !hasAssignedRoutine || portalMode === 'basic'
  const activeBasicTemplate = BASIC_ROUTINE_TEMPLATES.find((tpl) => tpl.id === selectedBasicId) ?? recommendedBasic
  const displayedRoutine: Routine | undefined = showingBasic ? activeBasicTemplate : routine
  const days = displayedRoutine?.days ?? []
  const selectedDay = days.find((day) => day.id === selectedDayId) ?? days[0]

  const clientLogs = useMemo(
    () => [...logs].filter((log) => !client || log.clientId === client.id).sort((a, b) => b.completedAt.localeCompare(a.completedAt)),
    [client, logs],
  )
  const routineLogs = useMemo(() => {
    if (showingBasic) {
      return clientLogs.filter((log) => !log.assignmentId && log.routineDayTitle.startsWith(activeBasicTemplate.name))
    }
    return clientLogs.filter((log) => log.assignmentId === assignment?.id)
  }, [activeBasicTemplate.name, assignment?.id, clientLogs, showingBasic])

  const completionRate = days.length ? Math.min(100, Math.round((routineLogs.length / Math.max(days.length * 2, 1)) * 100)) : 0
  const weekData = Array.from({ length: 7 }, (_, index) => {
    const date = new Date()
    date.setDate(date.getDate() - (6 - index))
    const count = clientLogs.filter((log) => new Date(log.completedAt).toDateString() === date.toDateString()).length
    return { day: date.toLocaleDateString('es-ES', { weekday: 'short' }).slice(0, 2).toUpperCase(), count, today: index === 6 }
  })

  const premiumStats = useMemo(() => {
    let totalSets = 0
    let totalVolumeKg = 0
    for (const log of clientLogs) {
      for (const entry of log.entries) {
        if (entry.sets?.length) {
          totalSets += entry.sets.length
          for (const s of entry.sets) {
            const w = Number(s.weight) || 0
            const r = Number(s.reps) || 0
            totalVolumeKg += w * r
          }
        } else {
          totalSets += 1
          totalVolumeKg += (Number(entry.weight) || 0) * (Number(entry.reps) || 0)
        }
      }
    }
    const activeDaysThisWeek = weekData.filter((d) => d.count > 0).length
    return { totalSets, totalVolumeKg: Math.round(totalVolumeKg), activeDaysThisWeek }
  }, [clientLogs, weekData])

  const complete = async (comments: string, entries: WorkoutEntry[]) => {
    if (!selectedDay || !displayedRoutine) return
    setError('')
    try {
      await onComplete(selectedDay, comments, entries, displayedRoutine, showingBasic)
      setShowWorkout(false)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo guardar tu entrenamiento.')
      throw reason
    }
  }

  if (!client) return <div className="client-portal-empty"><EmptyState icon={<Avatar name="AT" />} title="Tu portal está listo" detail="Cuando tu entrenador vincule tu cuenta a un perfil de cliente, verás tu rutina aquí." /></div>
  const membershipLabels = { active: 'Activa', pending: 'Pendiente', expired: 'Vencida', suspended: 'Suspendida' }
  if (client.membershipStatus !== 'active') return <div className="panel membership-notice">
    <h1>Hola, {client.name.split(' ')[0]}</h1>
    <p>Estado de tu membresía: <strong>{membershipLabels[client.membershipStatus] ?? 'No disponible'}</strong></p>
    <p>Las rutinas y los registros están disponibles cuando tu membresía está activa. Contacta con el administrador para más información.</p>
  </div>

  return <div className="client-portal">
    <div className="client-hello">
      <div>
        <p className="eyebrow">TU ESPACIO · {new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }).toUpperCase()}</p>
        <h1>Hola, {client.name.split(' ')[0]} <span>✦</span></h1>
        <p className="page-subtitle">Cada sesión te acerca un poco más a tu objetivo.</p>
      </div>
      <div className="hello-avatar">
        <Avatar name={client.name} />
        <span><i /> {client.membership === 'premium_plus' ? 'PREMIUM PLUS' : client.membership === 'premium' ? 'PREMIUM' : 'BÁSICA'} · ACTIVA</span>
      </div>
    </div>

    <section className="client-motivation">
      <div className="motivation-copy">
        <span className="motivation-kicker"><Sparkles size={15} /> {showingBasic ? 'RUTINA BÁSICA RECOMENDADA' : 'TU PLAN PERSONALIZADO'}</span>
        <h2>{client.goal || 'Tu progreso, a tu ritmo.'}</h2>
        <p>{displayedRoutine ? `${displayedRoutine.name} · ${displayedRoutine.durationWeeks} semanas` : 'Constancia antes que perfección. Vamos paso a paso.'}</p>
        <div className="motivation-progress">
          <span>Progreso del ciclo</span>
          <div className="progress-track"><i style={{ width: `${completionRate}%` }} /></div>
          <strong>{completionRate}%</strong>
        </div>
      </div>
      <div className="motivation-stats">
        <div><span className="stat-icon"><Flame size={18} /></span><strong>{routineLogs.length}</strong><small>sesiones del plan</small></div>
        <span className="motivation-divider" />
        <div><span className="stat-icon"><Target size={18} /></span><strong>{days.length}</strong><small>días por ciclo</small></div>
      </div>
      <span className="motivation-decoration">✳</span>
    </section>

    {/* Pestañas rápidas exclusivas para celular */}
    <div className="client-mobile-tabs" role="tablist" aria-label="Secciones de tu entrenamiento">
      <button type="button" role="tab" aria-selected={mobileSection === 'workout'} className={mobileSection === 'workout' ? 'active' : ''} onClick={() => setMobileSection('workout')}>
        <Dumbbell size={17} /> <span>Rutina</span>
      </button>
      <button type="button" role="tab" aria-selected={mobileSection === 'history'} className={mobileSection === 'history' ? 'active' : ''} onClick={() => setMobileSection('history')}>
        <History size={17} /> <span>Historial ({clientLogs.length})</span>
      </button>
      <button type="button" role="tab" aria-selected={mobileSection === 'progress'} className={mobileSection === 'progress' ? 'active' : ''} onClick={() => setMobileSection('progress')}>
        <Activity size={17} /> <span>Constancia</span>
      </button>
    </div>

    <section className="portal-content-grid">
      <div className={`portal-routine-column ${mobileSection !== 'workout' ? 'mobile-hidden-panel' : ''}`}>
        <div className="portal-section-heading">
          <div>
            <h2>{showingBasic ? 'Biblioteca de rutinas básicas' : 'Tu rutina personalizada'}</h2>
            <p>
              {isBasicPlan
                ? 'Tu membresía Básica incluye acceso completo a nuestras 6 rutinas generales guiadas con GIF.'
                : hasAssignedRoutine
                  ? 'Tu membresía incluye tu plan personalizado y las rutinas básicas de apoyo.'
                  : 'Mientras tu coach ajusta tu plan personalizado, puedes entrenar con cualquiera de estas rutinas.'}
            </p>
          </div>
          {hasAssignedRoutine ? (
            <div className="filter-tabs">
              <button type="button" className={!showingBasic ? 'selected' : ''} onClick={() => { setPortalMode('assigned'); setSelectedDayId('') }}>Mi plan</button>
              <button type="button" className={showingBasic ? 'selected' : ''} onClick={() => { setPortalMode('basic'); setSelectedDayId('') }}><BookOpen size={14} /> Básicas</button>
            </div>
          ) : isBasicPlan ? (
            <span className="routine-cycle"><Lock size={11} /> PLAN BÁSICA</span>
          ) : (
            displayedRoutine && <span className="routine-cycle">{displayedRoutine.durationWeeks} SEMANAS</span>
          )}
        </div>

        {showingBasic && (
          <div className="basic-routine-picker">
            {BASIC_ROUTINE_TEMPLATES.map((tpl) => {
              const isSelected = activeBasicTemplate.id === tpl.id
              const isRecommended = recommendedBasic.id === tpl.id
              return (
                <button
                  type="button"
                  key={tpl.id}
                  className={`basic-routine-chip ${isSelected ? 'selected' : ''}`}
                  onClick={() => { setSelectedBasicId(tpl.id); setSelectedDayId('') }}
                >
                  <div className="basic-routine-chip-top">
                    <span>{tpl.goal}</span>
                    {isRecommended && <em>Sugerida</em>}
                  </div>
                  <strong>{tpl.name}</strong>
                  <small>{tpl.days.length} días · {tpl.equipmentLabel}</small>
                </button>
              )
            })}
          </div>
        )}

        {displayedRoutine && (
          <>
            <div className="day-selector">
              {days.map((day) => {
                const completed = showingBasic
                  ? routineLogs.some((log) => log.routineDayTitle === `${displayedRoutine.name} · ${day.title}`)
                  : routineLogs.some((log) => log.routineDayId === day.id || log.routineDayTitle === day.title)
                const selected = (selectedDay?.id ?? '') === day.id
                return (
                  <button className={`day-selector-item ${selected ? 'selected' : ''} ${completed ? 'completed' : ''}`} key={day.id} onClick={() => setSelectedDayId(day.id)}>
                    <span className="day-selector-top"><span>DÍA {String(day.number).padStart(2, '0')}</span>{completed && <Check size={16} />}</span>
                    <strong>{day.title}</strong>
                    <small>{day.focus || `${day.exercises.length} ejercicios`}</small>
                  </button>
                )
              })}
            </div>
            {selectedDay ? (
              <article className="selected-workout-card">
                <div className="selected-workout-heading">
                  <div>
                    <span className="session-kicker"><span /> SESIÓN {String(selectedDay.number).padStart(2, '0')}</span>
                    <h3>{selectedDay.focus || selectedDay.title}</h3>
                    <p><Dumbbell size={15} /> {selectedDay.exercises.length} ejercicios <span>·</span><Clock3 size={15} /> {Math.round(selectedDay.exercises.reduce((total, move) => total + move.sets * 2 + move.restSeconds * move.sets / 60, 0))} min aprox.</p>
                  </div>
                  <span className="workout-day-mark">{String(selectedDay.number).padStart(2, '0')}</span>
                </div>
                <div className="portal-exercise-list">
                  {selectedDay.exercises.map((move, index) => {
                    const gifSrc = resolveExerciseMedia(move.mediaUrl, move.name, move.muscleGroup)
                    return (
                      <div className="portal-exercise" key={move.id}>
                        <div className="portal-exercise-top">
                          <button type="button" className="portal-media-button" onClick={() => setPreviewMove(move)} aria-label={`Ampliar GIF de ${move.name}`}>
                            <img className="portal-exercise-media" src={gifSrc} alt={`GIF de ${move.name}`} loading="lazy" />
                            <span className="gif-badge-mini">GIF</span>
                          </button>
                          <div className="portal-exercise-main">
                            <div className="portal-exercise-title-row">
                              <span className="exercise-index">{String(index + 1).padStart(2, '0')}</span>
                              <strong>{move.name}</strong>
                            </div>
                            <span className="portal-exercise-sub">{move.muscleGroup}{move.equipment ? ` · ${move.equipment}` : ''}</span>
                            <div className="mobile-prescription-pills">
                              <span className="rx-pill rx-pill-primary">{move.sets} × {move.reps}</span>
                              <span className="rx-pill">Descanso {move.restSeconds}s</span>
                              {move.suggestedLoad && <span className="rx-pill">{move.suggestedLoad}</span>}
                            </div>
                          </div>
                          <div className="exercise-prescription desktop-only-rx">
                            <strong>{move.sets} <small>×</small> {move.reps}</strong>
                            <span>{move.suggestedLoad || 'A elección'} · {move.restSeconds}s</span>
                            <span>Tempo {move.tempo || 'libre'}</span>
                          </div>
                        </div>
                        <p className="portal-instruction">{move.instructions}</p>
                        <div className="portal-links-row">
                          <button type="button" className="text-link" onClick={() => setPreviewMove(move)}>Ver demostración grande</button>
                          {safeHttpUrl(move.videoUrl) && <a className="portal-video-link" href={safeHttpUrl(move.videoUrl)} target="_blank" rel="noreferrer">Ver video <ExternalLink size={14} /></a>}
                        </div>
                      </div>
                    )
                  })}
                </div>
                <Button className="start-workout-button" onClick={() => setShowWorkout(true)}>
                  <Play size={18} fill="currentColor" /> Registrar entrenamiento <ArrowRight size={18} />
                </Button>
              </article>
            ) : null}
          </>
        )}
      </div>

      <aside className="portal-side-column">
        {isPremiumPlus && (
          <article className={`panel coach-premium-panel ${mobileSection === 'history' ? 'mobile-hidden-panel' : ''}`}>
            <div className="coach-premium-heading">
              <span><Award size={18} /></span>
              <div>
                <h2>Seguimiento Premium Plus</h2>
                <p>Métricas avanzadas para ti y tu coach</p>
              </div>
            </div>
            <div className="coach-metrics">
              <div><small>Series totales</small><strong>{premiumStats.totalSets}</strong></div>
              <div><small>Volumen (kg)</small><strong>{premiumStats.totalVolumeKg.toLocaleString('es-MX')}</strong></div>
              <div><small>Días / sem</small><strong>{premiumStats.activeDaysThisWeek}/7</strong></div>
            </div>
            <p>{client.notes || 'Tu entrenador supervisa tus cargas y evolución semana a semana.'}</p>
          </article>
        )}
        <article className={`panel progress-panel ${mobileSection !== 'progress' ? 'mobile-hidden-panel' : ''}`}>
          <div className="panel-heading"><div><h2>Tu constancia</h2><p>Últimos 7 días</p></div><Activity size={19} className="panel-heading-icon" /></div>
          <div className="portal-week-chart">{weekData.map((item, index) => <div className="portal-week-day" key={`${item.day}-${index}`}><div className="portal-bar-track"><i className={item.count ? 'has-activity' : ''} style={{ height: item.count ? '100%' : '14%' }} /></div><span className={item.today ? 'today' : ''}>{item.day}</span></div>)}</div>
          <div className="chart-caption"><span><i /> Sesiones registradas</span><strong>{clientLogs.length} <small>en total</small></strong></div>
        </article>
        <article className={`panel history-panel ${mobileSection !== 'history' ? 'mobile-hidden-panel' : ''}`}>
          <div className="panel-heading"><div><h2>Historial</h2><p>Toca una sesión para ver tus pesos y series</p></div><span className="history-count">{clientLogs.length}</span></div>
          {clientLogs.length ? <div className="history-list">{clientLogs.slice(0, 8).map((log) => {
            const logDay = routine?.days.find((day) => day.id === log.routineDayId)
            return <button type="button" className="history-item history-item-button" key={log.id} onClick={() => setSelectedLog(log)}>
              <span className="history-check"><CheckCircle2 size={18} /></span>
              <div>
                <strong>{log.routineDayFocus || logDay?.focus || log.routineDayTitle || logDay?.title || 'Sesión completada'}</strong>
                <span>{new Date(log.completedAt).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })} · {log.entries.length} ejercicios</span>
              </div>
              <ChevronRight size={18} />
            </button>
          })}</div> : <div className="history-empty"><p>Aquí aparecerá tu historial cuando completes tu primera sesión.</p></div>}
        </article>
        {client.notes && !isPremiumPlus && !isBasicPlan && <article className={`coach-note ${mobileSection === 'history' ? 'mobile-hidden-panel' : ''}`}><span><Sparkles size={17} /></span><div><strong>Nota de tu entrenador</strong><p>{client.notes}</p></div></article>}
      </aside>
    </section>

    {error && <div className="portal-error" role="alert">{error}</div>}
    {showWorkout && selectedDay && <WorkoutModal day={selectedDay} onClose={() => setShowWorkout(false)} onSave={complete} />}
    {selectedLog && <WorkoutLogDetailModal log={selectedLog} onClose={() => setSelectedLog(null)} />}
    {previewMove && (
      <Modal title={previewMove.name} description={`${previewMove.muscleGroup} · ${previewMove.sets} × ${previewMove.reps}`} onClose={() => setPreviewMove(null)}>
        <div className="stack-form">
          <div className="gif-modal-stage">
            <img src={resolveExerciseMedia(previewMove.mediaUrl, previewMove.name, previewMove.muscleGroup)} alt={`GIF de ${previewMove.name}`} />
          </div>
          <div className="mobile-prescription-pills">
            <span className="rx-pill rx-pill-primary">{previewMove.sets} series × {previewMove.reps}</span>
            <span className="rx-pill">Descanso {previewMove.restSeconds}s</span>
            <span className="rx-pill">Tempo {previewMove.tempo || 'libre'}</span>
          </div>
          <p className="gif-modal-instructions">{previewMove.instructions}</p>
          <div className="form-actions">
            <Button type="button" variant="secondary" onClick={() => setPreviewMove(null)}>Cerrar</Button>
          </div>
        </div>
      </Modal>
    )}
  </div>
}
