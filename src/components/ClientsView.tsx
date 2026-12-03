import { useMemo, useState } from 'react'
import { ClipboardList, KeyRound, MessageSquare, MoreHorizontal, Plus, Search, Trash2, UserRound, UserRoundPlus, Users, Wand2 } from 'lucide-react'
import type { Client } from '../types'
import { Avatar, Button, EmptyState, Field, Modal } from './ui'

export function ClientsView({
  clients,
  getRoutineName,
  readOnlyManage = false,
  onAdd,
  onEdit,
  onDelete,
  onAssign,
  onAutoGenerate,
  onSaveRecommendation,
  onCreateAccount,
}: {
  clients: Client[]
  getRoutineName: (clientId: string) => string
  readOnlyManage?: boolean
  onAdd: () => void
  onEdit: (client: Client) => void
  onDelete: (client: Client) => void
  onAssign: (client: Client) => void
  onAutoGenerate: (client: Client) => void
  onSaveRecommendation: (client: Client, notes: string) => Promise<void>
  onCreateAccount: (client: Client) => void
}) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | 'active' | 'inactive'>('all')
  const [noteClient, setNoteClient] = useState<Client | null>(null)
  const filtered = useMemo(() => clients.filter((client) => {
    const matchesText = `${client.name} ${client.email} ${client.goal}`.toLowerCase().includes(query.toLowerCase())
    return matchesText && (filter === 'all' || client.status === filter)
  }), [clients, filter, query])
  const activeCount = clients.filter((client) => client.status === 'active').length
  const membershipLabels = { active: 'Activa', pending: 'Pendiente', expired: 'Vencida', suspended: 'Suspendida' }
  const planLabels = { basica: 'Básica', premium: 'Premium', premium_plus: 'Premium Plus' }

  return <div className="page-content">
    <div className="page-heading-row">
      <div>
        <p className="eyebrow">COMUNIDAD DEL GIMNASIO</p>
        <h1>Clientes <span className="count-pill">{clients.length}</span></h1>
        <p className="page-subtitle">
          {readOnlyManage
            ? 'Vista de entrenador: consulta el perfil de cada cliente y recomiéndale su rutina.'
            : 'Suscripciones y clientes compartidos en tiempo real para todo el equipo.'}
        </p>
      </div>
      {!readOnlyManage && <Button onClick={onAdd}><Plus size={16} /> Añadir cliente</Button>}
    </div>
    <div className="client-overview-strip">
      <div><span className="strip-icon"><Users size={18} /></span><span><strong>{activeCount}</strong><small> Activos ahora</small></span></div>
      <span className="strip-divider" />
      <div><span className="strip-stat">{clients.filter((client) => client.status === 'inactive').length}</span><span><small>En pausa</small></span></div>
      <span className="strip-divider" />
      <p>{readOnlyManage ? 'Modo Entrenador Básico: solo ver y recomendar rutinas.' : 'Todos los entrenadores ven el mismo padrón y estado de suscripciones.'}</p>
    </div>
    <section className="panel clients-list-panel">
      <div className="list-toolbar"><div className="search-field"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por nombre, objetivo..." /></div><div className="toolbar-right"><div className="filter-tabs">{(['all', 'active', 'inactive'] as const).map((value) => <button className={filter === value ? 'selected' : ''} key={value} onClick={() => setFilter(value)}>{value === 'all' ? 'Todos' : value === 'active' ? 'Activos' : 'En pausa'}</button>)}</div></div></div>
      {filtered.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>CLIENTE</th><th>OBJETIVO</th><th>RUTINA</th><th>MEMBRESÍA</th><th>INICIO</th><th>ESTADO</th><th><span className="sr-only">Acciones</span></th></tr></thead><tbody>{filtered.map((client) => <tr key={client.id}>
        <td><div className="table-client"><Avatar name={client.name} size="small" /><div><strong>{client.name}</strong><span>{client.email || client.phone || 'Sin contacto'}</span></div></div></td>
        <td><span className="table-goal">{client.goal}</span><small className="table-meta">{client.level}</small></td>
        <td>{getRoutineName(client.id) ? <span className="plan-tag"><ClipboardList size={13} />{getRoutineName(client.id)}</span> : <span className="no-plan">Sin rutina asignada</span>}</td>
        <td>{planLabels[client.membership]}<small className="table-meta">{membershipLabels[client.membershipStatus] ?? 'No disponible'}</small></td>
        <td className="date-cell">{new Date(`${client.startDate}T12:00:00`).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
        <td><span className={`status-badge ${client.status}`}><i />{client.status === 'active' ? 'Activo' : 'En pausa'}</span></td>
        <td>
          <div className="table-actions">
            <button title="Recomendar / Autogenerar rutina" aria-label={`Autogenerar rutina para ${client.name}`} className="icon-button row-action" onClick={() => onAutoGenerate(client)} disabled={client.status !== 'active' || client.membership === 'basica'}><Wand2 size={15} /></button>
            <button title="Recomendar / Asignar rutina existente" aria-label={`Asignar rutina a ${client.name}`} className="icon-button row-action" onClick={() => onAssign(client)} disabled={client.status !== 'active' || client.membership === 'basica'}><UserRoundPlus size={16} /></button>
            <button title="Dejar recomendación o nota de entrenamiento" aria-label={`Nota para ${client.name}`} className="icon-button row-action" onClick={() => setNoteClient(client)}><MessageSquare size={15} /></button>
            {!readOnlyManage && (
              <>
                <button title={client.hasAccount ? 'Cuenta vinculada' : 'Crear acceso'} aria-label={`Crear acceso para ${client.name}`} className="icon-button row-action" onClick={() => onCreateAccount(client)} disabled={!client.email || client.hasAccount}><KeyRound size={16} /></button>
                <button title="Editar cliente y suscripción" aria-label={`Editar ${client.name}`} className="icon-button row-action" onClick={() => onEdit(client)}><MoreHorizontal size={17} /></button>
                <button title="Eliminar cliente" aria-label={`Eliminar ${client.name}`} className="icon-button row-action danger-icon" onClick={() => onDelete(client)}><Trash2 size={16} /></button>
              </>
            )}
          </div>
        </td>
      </tr>)}</tbody></table></div> : <EmptyState icon={<UserRound size={20} />} title={query ? 'No encontramos coincidencias' : 'Todavía no hay clientes'} detail={query ? 'Prueba con otro nombre u objetivo.' : readOnlyManage ? 'Cuando el administrador registre clientes aparecerán aquí.' : 'Añade a tu primer cliente para comenzar a crear planes.'} action={!query && !readOnlyManage ? <Button onClick={onAdd}><Plus size={16} /> Añadir cliente</Button> : undefined} />}
    </section>

    {noteClient && (
      <CoachRecommendationModal
        client={noteClient}
        onClose={() => setNoteClient(null)}
        onSave={onSaveRecommendation}
      />
    )}
  </div>
}

function CoachRecommendationModal({
  client,
  onClose,
  onSave,
}: {
  client: Client
  onClose: () => void
  onSave: (client: Client, notes: string) => Promise<void>
}) {
  const [notes, setNotes] = useState(client.notes)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      await onSave(client, notes)
      onClose()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo guardar la recomendación.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title={`Recomendación para ${client.name.split(' ')[0]}`} description={`Objetivo: ${client.goal} · Nivel: ${client.level}`} onClose={onClose}>
      <form className="stack-form modal-form" onSubmit={submit}>
        <Field label="Indicaciones o recomendación del entrenador" hint="El cliente verá esta recomendación en su portal personal.">
          <textarea rows={4} autoFocus value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ej. Te recomiendo enfocarte en técnica esta semana y descansar 90 s en sentadilla..." />
        </Field>
        {error && <div className="inline-error" role="alert">{error}</div>}
        <div className="form-actions">
          <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button type="submit" disabled={saving}>{saving ? 'Guardando…' : 'Guardar recomendación'}</Button>
        </div>
      </form>
    </Modal>
  )
}
