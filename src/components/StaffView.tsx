import { useState } from 'react'
import { AlertTriangle, Check, Copy, Eye, EyeOff, Plus, RefreshCw, Shield, ShieldCheck, Trash2, Users } from 'lucide-react'
import { SUPER_ADMIN_EMAIL } from '../lib/backend'
import type { StaffMember } from '../types'
import { generateTempPassword } from './ManualAccountModal'
import { Avatar, Button, EmptyState, Field, Modal } from './ui'

export function StaffView({
  staff,
  currentUserEmail,
  onCreateCoach,
  onDeleteCoach,
}: {
  staff: StaffMember[]
  currentUserEmail: string
  onCreateCoach: (fullName: string, email: string, password: string) => Promise<void>
  onDeleteCoach: (member: StaffMember) => Promise<void>
}) {
  const isSuperAdmin = currentUserEmail.trim().toLowerCase() === SUPER_ADMIN_EMAIL
  const [showCreate, setShowCreate] = useState(false)
  const [memberToDelete, setMemberToDelete] = useState<StaffMember | null>(null)

  const coachesCount = staff.filter((m) => m.role === 'coach').length
  const adminsCount = staff.filter((m) => m.role === 'trainer').length

  return (
    <div className="page-content">
      <div className="page-heading-row">
        <div>
          <p className="eyebrow">EQUIPO COMPARTIDO</p>
          <h1>Administradores y Entrenadores <span className="count-pill">{staff.length}</span></h1>
          <p className="page-subtitle">Todos los miembros ven los mismos clientes y suscripciones del gimnasio.</p>
        </div>
        {isSuperAdmin && (
          <Button onClick={() => setShowCreate(true)}>
            <Plus size={16} /> Añadir entrenador básico
          </Button>
        )}
      </div>

      <div className="routine-banner">
        <div className="banner-sparkle"><ShieldCheck size={20} /></div>
        <div>
          <strong>Permisos por nivel de acceso</strong>
          <p>
            <strong>Administrador General ({SUPER_ADMIN_EMAIL}):</strong> gestiona clientes, membresías, catálogo y da de alta entrenadores.
            {' · '}
            <strong>Admin Básico (Entrenador):</strong> solo puede ver clientes/suscripciones y recomendar o asignarles rutinas.
          </p>
        </div>
        <div className="banner-stat">
          <strong>{coachesCount}</strong>
          <span>entrenadores básicos</span>
        </div>
      </div>

      {!isSuperAdmin && (
        <div className="assignment-note">
          <span>✦</span> Estás conectado como <strong>{currentUserEmail}</strong>. Para crear o eliminar entrenadores básicos, inicia sesión con <strong>{SUPER_ADMIN_EMAIL}</strong>.
        </div>
      )}

      <section className="panel clients-list-panel">
        <div className="list-toolbar">
          <div>
            <strong>Miembros con acceso al panel ({adminsCount} admin · {coachesCount} básicos)</strong>
          </div>
        </div>
        {staff.length ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>MIEMBRO</th>
                  <th>NIVEL DE ACCESO</th>
                  <th>PERMISOS</th>
                  <th>ALTA</th>
                  <th><span className="sr-only">Acciones</span></th>
                </tr>
              </thead>
              <tbody>
                {staff.map((member) => {
                  const isMain = member.email.toLowerCase() === SUPER_ADMIN_EMAIL
                  return (
                    <tr key={member.id}>
                      <td>
                        <div className="table-client">
                          <Avatar name={member.fullName} size="small" />
                          <div>
                            <strong>{member.fullName}</strong>
                            <span>{member.email}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={`status-badge ${member.role === 'trainer' ? 'active' : 'inactive'}`}>
                          <i />
                          {isMain ? 'Admin General' : member.role === 'trainer' ? 'Administrador' : 'Admin Básico · Coach'}
                        </span>
                      </td>
                      <td>
                        <span className="table-goal">
                          {member.role === 'trainer'
                            ? 'Control total (clientes, membresías y rutinas)'
                            : 'Solo ver clientes y recomendar/asignar rutinas'}
                        </span>
                      </td>
                      <td className="date-cell">
                        {new Date(member.createdAt).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </td>
                      <td>
                        <div className="table-actions">
                          {isSuperAdmin && member.role === 'coach' && (
                            <button
                              title={`Eliminar acceso de ${member.fullName}`}
                              aria-label={`Eliminar acceso de ${member.fullName}`}
                              className="icon-button row-action danger-icon"
                              onClick={() => setMemberToDelete(member)}
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={<Users size={20} />}
            title="Ejecuta la migración de equipo"
            detail="Aplica 20261202_shared_gym_and_staff_roles.sql en Supabase para visualizar y administrar la lista del equipo."
          />
        )}
      </section>

      {showCreate && (
        <CreateCoachModal
          onClose={() => setShowCreate(false)}
          onCreate={onCreateCoach}
        />
      )}

      {memberToDelete && (
        <DeleteCoachModal
          member={memberToDelete}
          onClose={() => setMemberToDelete(null)}
          onConfirm={onDeleteCoach}
        />
      )}
    </div>
  )
}

function CreateCoachModal({
  onClose,
  onCreate,
}: {
  onClose: () => void
  onCreate: (fullName: string, email: string, password: string) => Promise<void>
}) {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState(() => generateTempPassword())
  const [showPassword, setShowPassword] = useState(true)
  const [saving, setSaving] = useState(false)
  const [createdDone, setCreatedDone] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')

  const copyCredentials = async () => {
    const msg = `Hola ${fullName.split(' ')[0]}, tu acceso de Entrenador en MY FIT GYM está listo:\n• Pestaña al entrar: Administrador / Entrenador\n• Correo: ${email.trim().toLowerCase()}\n• Contraseña temporal: ${password}\nEn tu primer ingreso te pedirá cambiarla. Podrás consultar a los clientes y recomendarles sus rutinas.`
    try {
      await navigator.clipboard.writeText(msg)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2500)
    } catch {
      setError('No se pudo copiar automáticamente.')
    }
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (password.length < 12 || password.length > 72) {
      setError('La contraseña temporal debe tener entre 12 y 72 caracteres.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await onCreate(fullName.trim(), email.trim().toLowerCase(), password)
      setCreatedDone(true)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo crear la cuenta del entrenador.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title={createdDone ? '¡Entrenador básico creado!' : 'Añadir administrador básico (Coach)'} description="Solo podrá ver clientes/suscripciones y recomendar o asignar rutinas." onClose={onClose}>
      {createdDone ? (
        <div className="stack-form modal-form">
          <div className="inline-success">
            Cuenta activa con permisos de <strong>solo lectura y recomendación de rutinas</strong>. Al entrar en la pestaña <strong>Administrador</strong> deberá cambiar su contraseña temporal.
          </div>
          <div className="credentials-card">
            <div><small>NOMBRE</small><strong>{fullName}</strong></div>
            <div><small>CORREO</small><strong>{email.trim().toLowerCase()}</strong></div>
            <div><small>CONTRASEÑA TEMPORAL</small><strong>{password}</strong></div>
          </div>
          <div className="form-actions">
            <Button type="button" variant="secondary" onClick={() => void copyCredentials()}>
              {copied ? <><Check size={16} /> Copiado</> : <><Copy size={16} /> Copiar acceso</>}
            </Button>
            <Button type="button" onClick={onClose}>Listo</Button>
          </div>
        </div>
      ) : (
        <form className="stack-form modal-form" onSubmit={submit}>
          <Field label="Nombre del entrenador">
            <input required minLength={2} autoFocus value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Ej. Coach Carlos Méndez" />
          </Field>
          <Field label="Correo electrónico">
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="coach@gym.com" />
          </Field>
          <Field label="Contraseña temporal inicial" hint="El entrenador deberá cambiarla obligatoriamente al iniciar sesión.">
            <div className="temp-password-row">
              <input
                type={showPassword ? 'text' : 'password'}
                minLength={12}
                maxLength={72}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button type="button" className="icon-button" onClick={() => setShowPassword((v) => !v)} title={showPassword ? 'Ocultar' : 'Mostrar'}>
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
              <button type="button" className="icon-button" onClick={() => setPassword(generateTempPassword())} title="Generar otra">
                <RefreshCw size={16} />
              </button>
            </div>
          </Field>
          <div className="assignment-note">
            <Shield size={15} /> No podrá crear/eliminar clientes, ni modificar membresías ni cuentas.
          </div>
          {error && <div className="inline-error" role="alert">{error}</div>}
          <div className="form-actions">
            <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>Cancelar</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Creando…' : 'Crear acceso básico'}</Button>
          </div>
        </form>
      )}
    </Modal>
  )
}

function DeleteCoachModal({
  member,
  onClose,
  onConfirm,
}: {
  member: StaffMember
  onClose: () => void
  onConfirm: (member: StaffMember) => Promise<void>
}) {
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  const confirm = async () => {
    setDeleting(true)
    setError('')
    try {
      await onConfirm(member)
      onClose()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo revocar el acceso.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Modal title="¿Revocar acceso de entrenador?" description={member.email} onClose={onClose}>
      <div className="stack-form modal-form">
        <div className="danger-warning-box" role="alert">
          <span className="danger-warning-icon"><AlertTriangle size={22} /></span>
          <div>
            <strong>Se eliminará el acceso de {member.fullName}</strong>
            <p>Ya no podrá entrar al panel del gimnasio. Los clientes y rutinas creadas en el gimnasio se conservan intactos.</p>
          </div>
        </div>
        {error && <div className="inline-error" role="alert">{error}</div>}
        <div className="form-actions">
          <Button type="button" variant="ghost" onClick={onClose} disabled={deleting}>Cancelar</Button>
          <Button type="button" variant="danger" onClick={() => void confirm()} disabled={deleting}>
            <Trash2 size={15} /> {deleting ? 'Revocando…' : 'Sí, eliminar acceso'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
