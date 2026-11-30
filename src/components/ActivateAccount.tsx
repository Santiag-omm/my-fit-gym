import { useState } from 'react'
import { Button, Field } from './ui'

export function ActivateAccount({ onActivate }: { onActivate: (password: string) => Promise<void> }) {
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (password !== confirmation) { setError('Las contraseñas no coinciden.'); return }
    if (password.length < 12) { setError('La contraseña debe tener al menos 12 caracteres.'); return }
    setSaving(true)
    setError('')
    try { await onActivate(password) }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'No se pudo establecer la contraseña.') }
    finally { setSaving(false) }
  }

  return <main className="loading-screen"><section className="panel activation-panel">
    <div className="brand brand-logo"><img src="/my-fit-gym-logo.svg" alt="MY FIT GYM" /></div>
    <h1>Activa tu cuenta</h1><p>Elige una contraseña segura y única para tu cuenta.</p>
    <form className="stack-form" onSubmit={submit}>
      <Field label="Nueva contraseña"><input type="password" autoComplete="new-password" minLength={12} required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
      <Field label="Confirmar contraseña"><input type="password" autoComplete="new-password" minLength={12} required value={confirmation} onChange={(e) => setConfirmation(e.target.value)} /></Field>
      {error && <div className="inline-error" role="alert">{error}</div>}
      <Button type="submit" disabled={saving}>{saving ? 'Guardando…' : 'Activar cuenta'}</Button>
    </form>
  </section></main>
}

export function ChangeTemporaryPassword({ onChange, onSignOut }: {
    onChange: (current: string, password: string) => Promise<void>
    onSignOut: () => Promise<void>
  }) {
    const [current, setCurrent] = useState('')
    const [password, setPassword] = useState('')
    const [confirmation, setConfirmation] = useState('')
    const [error, setError] = useState('')
    const [saving, setSaving] = useState(false)
    const submit = async (event: React.FormEvent) => {
      event.preventDefault()
      if (password !== confirmation) { setError('Las contraseñas no coinciden.'); return }
      if (password === current) { setError('La nueva contraseña debe ser diferente de la temporal.'); return }
      setSaving(true)
      setError('')
      try { await onChange(current, password) }
      catch (reason) { setError(reason instanceof Error ? reason.message : 'No se pudo cambiar la contraseña.') }
      finally { setSaving(false) }
    }
    return <main className="loading-screen"><section className="panel activation-panel">
      <div className="brand brand-logo"><img src="/my-fit-gym-logo.svg" alt="MY FIT GYM" /></div>
      <h1>Cambia tu contraseña</h1><p>Antes de continuar, sustituye la contraseña temporal por una contraseña personal.</p>
      <form className="stack-form" onSubmit={submit}>
        <Field label="Contraseña temporal"><input type="password" autoComplete="current-password" required value={current} onChange={(event) => setCurrent(event.target.value)} /></Field>
        <Field label="Nueva contraseña"><input type="password" autoComplete="new-password" minLength={12} maxLength={72} required value={password} onChange={(event) => setPassword(event.target.value)} /></Field>
        <Field label="Confirmar nueva contraseña"><input type="password" autoComplete="new-password" minLength={12} maxLength={72} required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></Field>
        {error && <div className="inline-error" role="alert">{error}</div>}
        <Button type="submit" disabled={saving}>{saving ? 'Guardando…' : 'Cambiar contraseña'}</Button>
        <Button type="button" variant="ghost" onClick={() => void onSignOut().catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'No se pudo cerrar sesión.'))} disabled={saving}>Cerrar sesión</Button>
      </form>
    </section></main>
}
