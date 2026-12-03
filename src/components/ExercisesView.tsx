import { useMemo, useState } from 'react'
import { Download, Dumbbell, ExternalLink, Maximize2, Plus, Search, Wrench } from 'lucide-react'
import type { Exercise } from '../types'
import { safeHttpUrl } from '../lib/url'
import { resolveExerciseMedia } from '../lib/exerciseMedia'
import { BASE_CATALOG_EXERCISES, getMissingBaseExercises } from '../lib/catalog'
import { Button, EmptyState, Modal } from './ui'

export function ExercisesView({
  exercises,
  readOnly = false,
  onAdd,
  onEdit,
  onImportBase,
}: {
  exercises: Exercise[]
  readOnly?: boolean
  onAdd: () => void
  onEdit: (exercise: Exercise) => void
  onImportBase: () => Promise<void>
}) {
  const [query, setQuery] = useState('')
  const [muscle, setMuscle] = useState('Todos')
  const [importing, setImporting] = useState(false)
  const [previewExercise, setPreviewExercise] = useState<Exercise | null>(null)

  const combinedExercises = useMemo<(Exercise & { isBuiltIn?: boolean })[]>(() => {
    const savedNames = new Set(exercises.map((item) => item.name.trim().toLowerCase()))
    const builtIns = BASE_CATALOG_EXERCISES
      .filter((item) => !savedNames.has(item.name.trim().toLowerCase()))
      .map(({ tier: _t, pattern: _p, compound: _c, avoidIf: _a, ...ex }) => ({ ...ex, isBuiltIn: true }))
    return [...exercises, ...builtIns]
  }, [exercises])

  const missingCount = useMemo(() => getMissingBaseExercises(exercises).length, [exercises])
  const muscles = ['Todos', ...new Set(combinedExercises.map((exercise) => exercise.muscleGroup).sort())]
  const filtered = useMemo(() => combinedExercises.filter((exercise) => {
    const matchesText = `${exercise.name} ${exercise.muscleGroup} ${exercise.equipment}`.toLowerCase().includes(query.toLowerCase())
    return matchesText && (muscle === 'Todos' || exercise.muscleGroup === muscle)
  }), [combinedExercises, muscle, query])

  const handleImport = async () => {
    setImporting(true)
    try {
      await onImportBase()
    } finally {
      setImporting(false)
    }
  }

  return <div className="page-content">
    <div className="page-heading-row">
      <div>
        <p className="eyebrow">TU BIBLIOTECA</p>
        <h1>Ejercicios <span className="count-pill">{combinedExercises.length}</span></h1>
        <p className="page-subtitle">Catálogo gratuito integrado con demostraciones animadas en GIF.</p>
      </div>
      {!readOnly && (
        <div className="heading-actions">
          {missingCount > 0 && (
            <Button variant="secondary" onClick={() => void handleImport()} disabled={importing}>
              <Download size={15} /> {importing ? 'Guardando…' : `Guardar base en mi cuenta (${missingCount})`}
            </Button>
          )}
          <Button onClick={onAdd}><Plus size={16} /> Añadir ejercicio</Button>
        </div>
      )}
    </div>
    <div className="catalog-summary"><div className="catalog-summary-icon"><Dumbbell size={20} /></div><div><strong>{combinedExercises.length} ejercicios con GIF animado listos para usar</strong><p>Todos los GIFs están incluidos gratis en la aplicación y disponibles al crear o autogenerar rutinas.</p></div><div className="catalog-muscle-count">{Math.max(0, muscles.length - 1)}<span>grupos musculares</span></div></div>
    <section className="panel exercise-library">
      <div className="list-toolbar"><div className="search-field"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar ejercicios o equipo..." /></div><div className="muscle-select"><Wrench size={15} /><select aria-label="Filtrar por grupo muscular" value={muscle} onChange={(event) => setMuscle(event.target.value)}>{muscles.map((value) => <option key={value}>{value}</option>)}</select></div></div>
      {filtered.length ? <div className="exercise-grid">{filtered.map((exercise, index) => {
        const mediaSrc = resolveExerciseMedia(exercise.mediaUrl, exercise.name, exercise.muscleGroup)
        return <article className={`exercise-card exercise-tone-${index % 4}`} key={exercise.id}>
          <div className="exercise-card-top">
            <span className="exercise-muscle-tag">{exercise.muscleGroup}</span>
            {!readOnly && (
              <button
                aria-label={`Editar ${exercise.name}`}
                title="Personalizar o editar ejercicio"
                className="icon-button"
                onClick={() => onEdit(exercise.isBuiltIn ? { ...exercise, id: '' } : exercise)}
              >
                •••
              </button>
            )}
          </div>
          <button type="button" className="exercise-media-wrap" onClick={() => setPreviewExercise(exercise)} aria-label={`Ver demostración animada de ${exercise.name}`}>
            <img className="exercise-media" src={mediaSrc} alt={`Demostración animada de ${exercise.name}`} loading="lazy" />
            <span className="gif-badge">GIF GRATIS</span>
            <span className="gif-zoom-icon"><Maximize2 size={12} /></span>
          </button>
          <h3>{exercise.name}</h3>
          <p className="exercise-equipment">{exercise.equipment || 'Sin equipo específico'}</p>
          <p className="exercise-instructions">{exercise.instructions}</p>
          <div className="exercise-card-foot"><span>{exercise.isBuiltIn ? 'INCLUIDO EN APP' : 'PERSONALIZADO'}</span>{safeHttpUrl(exercise.videoUrl) ? <a href={safeHttpUrl(exercise.videoUrl)} target="_blank" rel="noreferrer">Ver video <ExternalLink size={13} /></a> : <button type="button" className="text-link" onClick={() => setPreviewExercise(exercise)}>Ampliar GIF</button>}</div>
        </article>
      })}</div> : <EmptyState icon={<Dumbbell size={21} />} title="No encontramos ejercicios" detail="Prueba con otros términos o cambia el filtro de grupo muscular." />}
    </section>
    {previewExercise && (
      <Modal title={previewExercise.name} description={`${previewExercise.muscleGroup}${previewExercise.equipment ? ` · ${previewExercise.equipment}` : ''}`} onClose={() => setPreviewExercise(null)}>
        <div className="stack-form">
          <div className="gif-modal-stage">
            <img src={resolveExerciseMedia(previewExercise.mediaUrl, previewExercise.name, previewExercise.muscleGroup)} alt={`GIF de ${previewExercise.name}`} />
          </div>
          <p className="gif-modal-instructions">{previewExercise.instructions}</p>
          <div className="form-actions">
            <Button type="button" variant="secondary" onClick={() => setPreviewExercise(null)}>Cerrar</Button>
          </div>
        </div>
      </Modal>
    )}
  </div>
}
