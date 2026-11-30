import { useState } from 'react'
import { Check, Copy, Eye, EyeOff, RefreshCw } from 'lucide-react'
import type { Client } from '../types'
import { Button, Field, Modal } from './ui'

export function generateTempPassword(): string {
  const words = ['Atleta', 'Fuerza', 'Meta', 'Ritmo', ' Pulso'.trim(), ' Energia'.trim()]
  const word = words[Math.floor(Math.random() * words.length)]
  const digits = String(1000 + Math.floor(Math.random() * 9000))
  return `MyFit-${word}${digits}!`
}

export function ManualAccountModal({ client, onClose, onCreate }: {
  client: Client
  onClose: () => void
  onCreate: (password: string) => Promise<void>
}) {
  const [password, setPassword] = useState(() => generateTempPassword())
  const [showPassword, setShowPassword] = useState(true)
  const [copied, setCopied] = useState(false)
  const [createdDone, setCreatedDone] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const copyCredentials = async () => {
    const message = `Hola ${client.name.split(' ')[0]}, tu acceso a MY FIT GYM está listo:\n• Correo: ${client.email}\n• Contraseña temporal: ${password}\nAl entrar elige "Cliente" y el sistema te pedirá crear tu contraseña personal.`
    try {
      await navigator.clipboard.writeText(message)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2500)
    } catch {
      setError('No se pudo copiar automáticamente; selecciona el texto manualmente.')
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
      await onCreate(password)
      setCreatedDone(true)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo crear el acceso.')
    } finally {
      setSaving(false)
    }
  }

  return <Modal title={createdDone ? '¡Acceso de cliente listo!' : 'Crear cuenta de cliente'} description={`${client.name} · ${client.email}`} onClose={onClose}>
    {createdDone ? (
      <div className="stack-form modal-form">
        <div className="inline-success">
          La cuenta fue creada. Cuando <strong>{client.name.split(' ')[0]}</strong> inicie sesión como <strong>Cliente</strong>, el sistema le pedirá obligatoriamente cambiar esta contraseña temporal y solo verá su portal según su membresía.
        </div>
        <div className="credentials-card">
          <div><small>CORREO</small><strong>{client.email}</strong></div>
          <div><small>CONTRASEÑA TEMPORAL</small><strong>{password}</strong></div>
        </div>
        <div className="form-actions">
          <Button type="button" variant="secondary" onClick={() => void copyCredentials()}>
            {copied ? <><Check size={16} /> Copiado para enviar</> : <><Copy size={16} /> Copiar mensaje de acceso</>}
          </Button>
          <Button type="button" onClick={onClose}>Listo</Button>
        </div>
      </div>
    ) : (
      <form className="stack-form modal-form" onSubmit={submit}>
        <p className="field-hint">
          Define una contraseña inicial (mínimo 12 caracteres) o usa la sugerida. En su primer ingreso el cliente deberá cambiarla por una propia.
        </p>
        <Field label="Contraseña inicial / temporal">
          <div className="temp-password-row">
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              minLength={12}
              maxLength={72}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            <button type="button" className="icon-button" title={showPassword ? 'Ocultar' : 'Mostrar'} onClick={() => setShowPassword((v) => !v)}>
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
            <button type="button" className="icon-button" title="Generar otra contraseña" onClick={() => setPassword(generateTempPassword())}>
              <RefreshCw size={16} />
            </button>
          </div>
        </Field>
        {error && <div className="inline-error" role="alert">{error}</div>}
        <div className="form-actions">
          <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button type="submit" disabled={saving}>{saving ? 'Creando cuenta…' : 'Crear acceso'}</Button>
        </div>
      </form>
    )}
  </Modal>
}
