import { useMemo, useState } from 'react'
import { Archive, BookOpen, CalendarDays, Copy, Download, Dumbbell, Edit3, Plus, Search, Sparkles, Wand2 } from 'lucide-react'
import type { Routine } from '../types'
import { BASIC_ROUTINE_TEMPLATES, type BasicRoutineTemplate } from '../lib/catalog'
import { Button, EmptyState } from './ui'

export function RoutinesView({
  routines,
  currentUserId = '',
  isFullAdmin = true,
  onAdd,
  onAutoGenerate,
  onImportTemplate,
  onAssignTemplate,
  onEdit,
  onAssign,
  onDuplicate,
  onArchive,
}: {
  routines: Routine[]
  currentUserId?: string
  isFullAdmin?: boolean
  onAdd: () => void
  onAutoGenerate: () => void
  onImportTemplate: (template: BasicRoutineTemplate) => Promise<void>
  onAssignTemplate: (template: BasicRoutineTemplate) => Promise<void>
  onEdit: (routine: Routine) => void
  onAssign: (routine: Routine) => void
  onDuplicate: (routine: Routine) => void
  onArchive: (routine: Routine) => void
}) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'active' | 'templates' | 'archived' | 'all'>(() => routines.length ? 'active' : 'templates')
  const [busyTemplateId, setBusyTemplateId] = useState('')

  const filtered = useMemo(() => routines.filter((routine) => {
    const matchesText = `${routine.name} ${routine.goal}`.toLowerCase().includes(query.toLowerCase())
    if (filter === 'templates') return false
    return matchesText && (filter === 'all' || (filter === 'archived' ? routine.archived : !routine.archived))
  }), [filter, query, routines])

  const filteredTemplates = useMemo(() => BASIC_ROUTINE_TEMPLATES.filter((tpl) => {
    return `${tpl.name} ${tpl.goal} ${tpl.recommendedLevel} ${tpl.equipmentLabel}`.toLowerCase().includes(query.toLowerCase())
  }), [query])

  const runTemplateAction = async (id: string, fn: () => Promise<void>) => {
    setBusyTemplateId(id)
    try {
      await fn()
    } finally {
      setBusyTemplateId('')
    }
  }

  return <div className="page-content">
    <div className="page-heading-row">
      <div>
        <p className="eyebrow">PLANIFICACIÓN</p>
        <h1>Rutinas <span className="count-pill">{routines.length}</span></h1>
        <p className="page-subtitle">Usa rutinas básicas listas, autogenera planes personalizados o diseña desde cero.</p>
      </div>
      <div className="heading-actions">
        <Button variant="secondary" onClick={onAutoGenerate}><Wand2 size={15} /> Autogenerar personalizada</Button>
        <Button onClick={onAdd}><Plus size={16} /> Crear manual</Button>
      </div>
    </div>

    <div className="routine-banner">
      <div className="banner-sparkle"><Sparkles size={20} /></div>
      <div>
        <strong>Sin captura manual innecesaria.</strong>
        <p>Importa plantillas básicas con un clic o genera rutinas a medida según objetivo, nivel, días y lesiones.</p>
      </div>
      <div className="banner-stat">
        <strong>{routines.filter((routine) => !routine.archived).length}</strong>
        <span>planes activos</span>
      </div>
    </div>

    <section className="panel routine-library">
      <div className="list-toolbar">
        <div className="search-field">
          <Search size={16} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar rutinas o plantillas..." />
        </div>
        <div className="filter-tabs">
          <button className={filter === 'active' ? 'selected' : ''} onClick={() => setFilter('active')}>Activas ({routines.filter((r) => !r.archived).length})</button>
          <button className={filter === 'templates' ? 'selected' : ''} onClick={() => setFilter('templates')}><BookOpen size={11} /> Básicas ({BASIC_ROUTINE_TEMPLATES.length})</button>
          <button className={filter === 'archived' ? 'selected' : ''} onClick={() => setFilter('archived')}>Archivadas</button>
          <button className={filter === 'all' ? 'selected' : ''} onClick={() => setFilter('all')}>Todas</button>
        </div>
      </div>

      {filter === 'templates' ? (
        <div className="routine-grid">
          {filteredTemplates.map((tpl, index) => {
            const colors = ['routine-art-lime', 'routine-art-purple', 'routine-art-blue', 'routine-art-orange']
            const movementCount = tpl.days.reduce((total, day) => total + day.exercises.length, 0)
            const isBusy = busyTemplateId === tpl.id
            return (
              <article className="routine-card" key={tpl.id}>
                <div className={`routine-card-art ${colors[index % colors.length]}`}>
                  <span className="routine-card-number">BASE {String(index + 1).padStart(2, '0')}</span>
                  <span className="routine-dumbbell"><Dumbbell size={39} strokeWidth={1.3} /></span>
                  <span className="routine-card-status">{tpl.recommendedLevel.toUpperCase()}</span>
                </div>
                <div className="routine-card-body">
                  <span className="routine-goal">{tpl.goal} · {tpl.equipmentLabel}</span>
                  <h3>{tpl.name}</h3>
                  <p className="template-summary">{tpl.summary}</p>
                  <div className="routine-card-meta">
                    <span><CalendarDays size={14} /> {tpl.durationWeeks} semanas</span>
                    <span><Dumbbell size={14} /> {tpl.days.length} días · {movementCount} ejercicios</span>
                  </div>
                  <div className="routine-card-actions">
                    <Button variant="secondary" disabled={isBusy} onClick={() => void runTemplateAction(tpl.id, () => onAssignTemplate(tpl))}>
                      <Plus size={14} /> Asignar directo
                    </Button>
                    <Button variant="ghost" disabled={isBusy} onClick={() => void runTemplateAction(tpl.id, () => onImportTemplate(tpl))}>
                      <Download size={14} /> Guardar copia
                    </Button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      ) : filtered.length ? (
        <div className="routine-grid">{filtered.map((routine, index) => {
          const colors = ['routine-art-lime', 'routine-art-purple', 'routine-art-blue', 'routine-art-orange']
          const movementCount = routine.days.reduce((total, day) => total + day.exercises.length, 0)
          const canManageRoutine = isFullAdmin || (Boolean(currentUserId) && routine.trainerId === currentUserId)
          return <article className={`routine-card ${routine.archived ? 'is-archived' : ''}`} key={routine.id}>
            <div className={`routine-card-art ${colors[index % colors.length]}`}><span className="routine-card-number">{String(index + 1).padStart(2, '0')}</span><span className="routine-dumbbell"><Dumbbell size={39} strokeWidth={1.3} /></span><span className="routine-card-status">{routine.archived ? 'ARCHIVADA' : 'ACTIVA'}</span>{canManageRoutine && <button aria-label={`Editar ${routine.name}`} className="routine-edit-float" onClick={() => onEdit(routine)}><Edit3 size={15} /></button>}</div>
            <div className="routine-card-body"><span className="routine-goal">{routine.goal}</span><h3>{routine.name}</h3><div className="routine-card-meta"><span><CalendarDays size={14} /> {routine.durationWeeks} semanas</span><span><Dumbbell size={14} /> {routine.days.length} días · {movementCount} ejercicios</span></div><div className="routine-card-actions"><Button variant="secondary" onClick={() => onAssign(routine)} disabled={routine.archived}><Plus size={15} /> Recomendar / Asignar</Button><div><button className="icon-button" title="Duplicar rutina" aria-label={`Duplicar ${routine.name}`} onClick={() => onDuplicate(routine)}><Copy size={15} /></button>{canManageRoutine && <button className="icon-button" title={routine.archived ? 'Restaurar rutina' : 'Archivar rutina'} aria-label={routine.archived ? 'Restaurar rutina' : 'Archivar rutina'} onClick={() => onArchive(routine)}><Archive size={15} /></button>}</div></div></div>
          </article>
        })}</div>
      ) : (
        <EmptyState
          icon={<Dumbbell size={21} />}
          title={query ? 'No encontramos esa rutina' : 'Aún no tienes rutinas guardadas'}
          detail={query ? 'Prueba con otro nombre u objetivo.' : 'Elige una plantilla básica lista o autogenera una rutina personalizada en segundos.'}
          action={!query ? <div className="empty-actions"><Button variant="secondary" onClick={() => setFilter('templates')}><BookOpen size={15} /> Ver rutinas básicas</Button><Button onClick={onAutoGenerate}><Wand2 size={15} /> Autogenerar rutina</Button></div> : undefined}
        />
      )}
    </section>
  </div>
}
