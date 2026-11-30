import { useState } from 'react'
import type { Client } from '../types'
import { Field, FormActions, Modal } from './ui'

export function ManualAccountModal({ client, onClose, onCreate }: {
  client: Client
  onClose: () => void
  onCreate: (password: string) => Promise<void>
}) {
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (password !== confirmation) { setError('Las contraseñas no coinciden.'); return }
    setSaving(true)
    setError('')
    try { await onCreate(password); onClose() }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'No se pudo crear el acceso.') }
    finally { setSaving(false) }
  }

  return <Modal title="Crear acceso" description={`Cuenta para ${client.name} · ${client.email}`} onClose={onClose}>
    <form className="stack-form modal-form" onSubmit={submit}>
      <p className="field-hint">Entrega el correo y la contraseña temporal por un canal privado. El cliente deberá cambiarla al iniciar sesión.</p>
      <Field label="Contraseña temporal"><input type="password" autoComplete="new-password" minLength={12} maxLength={72} required value={password} onChange={(event) => setPassword(event.target.value)} /></Field>
      <Field label="Confirmar contraseña temporal"><input type="password" autoComplete="new-password" minLength={12} maxLength={72} required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></Field>
      {error && <div className="inline-error" role="alert">{error}</div>}
      <FormActions onCancel={onClose} disabled={saving} submitText={saving ? 'Creando…' : 'Crear acceso'} />
    </form>
  </Modal>
}
