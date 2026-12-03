import { useEffect, useMemo, useState } from 'react'
import {
  Activity, Check, ClipboardList, Dumbbell, LayoutDashboard,
  LogOut, Menu, ShieldCheck, Sparkles, Users, X,
} from 'lucide-react'
import type { User } from '@supabase/supabase-js'
import { makeId } from './lib/id'
import { addWeeksISO, localTodayISO } from './lib/date'
import { getMissingBaseExercises, materializeRoutineTemplate, type BasicRoutineTemplate } from './lib/catalog'
import { generatePersonalizedRoutine } from './lib/routineGenerator'
import { isSupabaseConfigured, supabase } from './lib/supabase'
import {
  SUPER_ADMIN_EMAIL,
  changeTemporaryPassword, createClientAccount, createStaffAccount,
  deleteClient, deleteStaffMember, loadProfile, loadStaffMembers, loadWorkspace,
  passwordChangeRequired, saveAssignment, saveClient, saveExercise, saveExercises,
  saveRoutine, saveWorkout, setPassword, signIn, signOut,
  updateClientRecommendation, updateRoutineArchive,
} from './lib/backend'
import type { Assignment, Client, Exercise, Profile, Routine, RoutineDay, StaffMember, WorkoutEntry, WorkoutLog, WorkspaceData } from './types'
import { Avatar, Button } from './components/ui'
import { LoginView } from './components/LoginView'
import { ActivateAccount, ChangeTemporaryPassword } from './components/ActivateAccount'
import { ManualAccountModal } from './components/ManualAccountModal'
import { DashboardView } from './components/DashboardView'
import { ClientsView } from './components/ClientsView'
import { ClientFormModal, AssignmentModal, DeleteClientModal, type AutoRoutineChoice } from './components/ClientFormModal'
import { RoutinesView } from './components/RoutinesView'
import { RoutineFormModal } from './components/RoutineFormModal'
import { AutoRoutineModal } from './components/AutoRoutineModal'
import { ExercisesView } from './components/ExercisesView'
import { ExerciseFormModal } from './components/ExerciseFormModal'
import { StaffView } from './components/StaffView'
import { ClientPortal } from './components/ClientPortal'
import './style.css'

type View = 'dashboard' | 'clients' | 'routines' | 'exercises' | 'staff' | 'portal'
type ToastMessage = { type: 'success' | 'error' | 'info'; text: string }

const blankWorkspace: WorkspaceData = { clients: [], exercises: [], routines: [], assignments: [], logs: [] }

export default function App() {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured)
  const [authError, setAuthError] = useState('')
  const [authLoading, setAuthLoading] = useState(false)
  const [workspaceLoading, setWorkspaceLoading] = useState(isSupabaseConfigured)
  const [workspaceError, setWorkspaceError] = useState('')
  const [loadedUserId, setLoadedUserId] = useState('')
  const [data, setData] = useState<WorkspaceData>(blankWorkspace)
  const [staff, setStaff] = useState<StaffMember[]>([])
  const [view, setView] = useState<View>('dashboard')
  const [activation, setActivation] = useState(() => new URLSearchParams(window.location.search).get('activation') === 'invite')
  const [mustChangePassword, setMustChangePassword] = useState(false)
  const [workspaceVersion, setWorkspaceVersion] = useState(0)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const [clientModal, setClientModal] = useState<Client | 'new' | null>(null)
  const [clientToDelete, setClientToDelete] = useState<Client | null>(null)
  const [accountClient, setAccountClient] = useState<Client | null>(null)
  const [exerciseModal, setExerciseModal] = useState<Exercise | 'new' | null>(null)
  const [routineModal, setRoutineModal] = useState<Routine | 'new' | null>(null)
  const [autoRoutineModal, setAutoRoutineModal] = useState<{ client?: Client | null } | null>(null)
  const [assignmentModal, setAssignmentModal] = useState<{ client?: Client; routineId?: string } | null>(null)
  const [signingOut, setSigningOut] = useState(false)

  const currentRole = profile?.role
  const isFullAdmin = currentRole === 'trainer'
  const isCoach = currentRole === 'coach'
  const isStaff = isFullAdmin || isCoach
  const isSuperAdmin = isFullAdmin && (user?.email ?? '').trim().toLowerCase() === SUPER_ADMIN_EMAIL

  useEffect(() => {
    if (!supabase) return
    let active = true
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) {
        setUser(session?.user ?? null)
        setAuthReady(true)
      }
    })
    void supabase.auth.getSession().then(({ data: sessionData, error }) => {
      if (!active) return
      if (error) setAuthError(error.message)
      setUser(sessionData.session?.user ?? null)
      setAuthReady(true)
    })
    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!supabase || !authReady) return
    if (!user) {
      setProfile(null)
      setMustChangePassword(false)
      setData(blankWorkspace)
      setStaff([])
      setLoadedUserId('')
      setWorkspaceError('')
      setWorkspaceLoading(false)
      return
    }
    let active = true
    if (loadedUserId !== user.id || profile?.role === 'client') setWorkspaceLoading(true)
    setWorkspaceError('')
    void (async () => {
      try {
        const loadedProfile = await loadProfile(user)
        const mustChange = await passwordChangeRequired()
        if (mustChange) {
          if (!active) return
          setProfile(loadedProfile)
          setMustChangePassword(true)
          setData(blankWorkspace)
          setStaff([])
          setLoadedUserId(user.id)
          setWorkspaceLoading(false)
          return
        }
        const [loadedData, loadedStaff] = await Promise.all([
          loadWorkspace(),
          loadedProfile.role === 'trainer' ? loadStaffMembers() : Promise.resolve([]),
        ])
        if (!active) return
        setProfile(loadedProfile)
        setMustChangePassword(false)
        setData(loadedData)
        setStaff(loadedStaff)
        if (loadedUserId !== user.id) setView(loadedProfile.role === 'client' ? 'portal' : 'dashboard')
        setLoadedUserId(user.id)
        setWorkspaceLoading(false)
      } catch (reason) {
        if (!active) return
        setWorkspaceError(reason instanceof Error ? reason.message : 'No se pudieron cargar tus datos.')
        setProfile(null)
        setData(blankWorkspace)
        setStaff([])
        setLoadedUserId(user.id)
        setWorkspaceLoading(false)
      }
    })()
    return () => { active = false }
  }, [authReady, user, workspaceVersion])

  useEffect(() => {
    if (!supabase || !user || !profile || mustChangePassword) return
    const realtimeConfig = profile.role === 'client'
      ? { event: '*' as const, schema: 'public', table: 'clients', filter: `profile_id=eq.${user.id}` }
      : { event: '*' as const, schema: 'public', table: 'clients' }

    const channel = supabase.channel(`clients-shared-${user.id}`)
      .on('postgres_changes', realtimeConfig, () => {
        if (profile.role === 'client') setWorkspaceLoading(true)
        setWorkspaceVersion((version) => version + 1)
      })
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') setToast({ type: 'error', text: 'No se pudo actualizar el estado en tiempo real. Recarga la página para consultar los cambios.' })
      })
    return () => { void supabase?.removeChannel(channel) }
  }, [user, profile?.role, mustChangePassword])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 4200)
    return () => window.clearTimeout(timer)
  }, [toast])

  const activeClient = useMemo(() => {
    return profile?.role === 'client' ? data.clients[0] : undefined
  }, [data.clients, profile?.role])
  const activeAssignment = useMemo(() => {
    if (!activeClient) return undefined
    const today = localTodayISO()
    return data.assignments.filter((assignment) => assignment.clientId === activeClient.id && assignment.active && assignment.startDate <= today && assignment.endDate >= today).sort((a, b) => b.startDate.localeCompare(a.startDate))[0]
  }, [activeClient, data.assignments])
  const activeRoutine = data.routines.find((routine) => routine.id === activeAssignment?.routineId)

  const updateWorkspace = (updater: (current: WorkspaceData) => WorkspaceData) => setData((current) => updater(current))

  const handleSignIn = async (email: string, password: string, role: 'trainer' | 'client'): Promise<boolean> => {
    setAuthLoading(true)
    setAuthError('')
    try { await signIn(email, password, role); return true }
    catch (reason) { setAuthError(reason instanceof Error ? reason.message : 'No se pudo iniciar sesión.'); return false }
    finally { setAuthLoading(false) }
  }

  const handleSignOut = async () => {
    setSigningOut(true)
    try { await signOut(); setToast({ type: 'success', text: 'Has cerrado sesión.' }) }
    catch (reason) { setToast({ type: 'error', text: reason instanceof Error ? reason.message : 'No se pudo cerrar sesión.' }) }
    finally { setSigningOut(false) }
  }

  const saveClientRecord = async (value: Client, autoRoutine?: AutoRoutineChoice) => {
    let saved: Client = { ...value, id: value.id || makeId('client') }
    if (!user || !isFullAdmin) throw new Error('Solo un administrador general puede gestionar clientes y suscripciones.')
    await saveClient(saved, user.id)

    let accountNotice = ''
    if (!value.id && autoRoutine?.createAccountNow && saved.email.trim() && autoRoutine.tempPassword) {
      try {
        await createClientAccount(saved.id, autoRoutine.tempPassword)
        saved = { ...saved, hasAccount: true }
        accountNotice = ' Acceso temporal creado.'
      } catch (accountErr) {
        accountNotice = ` (Cliente guardado; revisa «Crear acceso»: ${accountErr instanceof Error ? accountErr.message : 'error en función'})`
      }
    }

    if (!value.id && autoRoutine?.enabled && saved.membership !== 'basica') {
      const { routine } = generatePersonalizedRoutine({
        clientName: saved.name,
        goal: saved.goal,
        level: saved.level,
        daysPerWeek: autoRoutine.daysPerWeek,
        equipment: autoRoutine.equipment,
        notes: saved.notes,
        existingExercises: data.exercises,
      })
      const withOwner: Routine = { ...routine, trainerId: user.id }
      await saveRoutine(withOwner)
      const assignment: Assignment = {
        id: makeId('assignment'),
        clientId: saved.id,
        routineId: withOwner.id,
        startDate: saved.startDate || localTodayISO(),
        endDate: addWeeksISO(saved.startDate || localTodayISO(), withOwner.durationWeeks),
        active: true,
      }
      await saveAssignment(assignment, user.id, false)
      updateWorkspace((current) => ({
        ...current,
        clients: [saved, ...current.clients],
        routines: [withOwner, ...current.routines],
        assignments: [...current.assignments, assignment],
      }))
      setToast({ type: 'success', text: `Cliente creado con su rutina personalizada asignada.${accountNotice}` })
      return
    }

    updateWorkspace((current) => ({ ...current, clients: current.clients.some((client) => client.id === saved.id) ? current.clients.map((client) => client.id === saved.id ? saved : client) : [saved, ...current.clients] }))
    setToast({ type: 'success', text: value.id ? 'Cliente y suscripción actualizados.' : `Cliente creado.${accountNotice || ' Puedes crear su acceso con el botón de llave.'}` })
  }

  const saveRecommendationForClient = async (target: Client, notes: string) => {
    if (!user || !isStaff) throw new Error('Solo el equipo de entrenadores puede guardar recomendaciones.')
    await updateClientRecommendation(target.id, notes)
    updateWorkspace((current) => ({
      ...current,
      clients: current.clients.map((item) => item.id === target.id ? { ...item, notes: notes.trim() } : item),
    }))
    setToast({ type: 'success', text: `Recomendación guardada para ${target.name.split(' ')[0]}.` })
  }

  const deleteClientRecord = async (target: Client) => {
    if (!user || !isFullAdmin) throw new Error('Solo un administrador general puede eliminar usuarios.')
    await deleteClient(target.id)
    updateWorkspace((current) => ({
      ...current,
      clients: current.clients.filter((item) => item.id !== target.id),
      assignments: current.assignments.filter((item) => item.clientId !== target.id),
      logs: current.logs.filter((item) => item.clientId !== target.id),
    }))
    setToast({ type: 'success', text: `Se eliminó a ${target.name} y todos sus registros asociados.` })
  }

  const handleCreateCoach = async (fullName: string, email: string, password: string) => {
    if (!isSuperAdmin) throw new Error(`Solo ${SUPER_ADMIN_EMAIL} puede crear cuentas de entrenador básico.`)
    await createStaffAccount(fullName, email, password)
    const updatedStaff = await loadStaffMembers()
    setStaff(updatedStaff)
    setToast({ type: 'success', text: `Entrenador básico (${fullName}) dado de alta.` })
  }

  const handleDeleteCoach = async (member: StaffMember) => {
    if (!isSuperAdmin) throw new Error(`Solo ${SUPER_ADMIN_EMAIL} puede revocar cuentas del equipo.`)
    await deleteStaffMember(member.id)
    setStaff((current) => current.filter((item) => item.id !== member.id))
    setToast({ type: 'success', text: `Se revocó el acceso de ${member.fullName}.` })
  }

  const saveExerciseRecord = async (value: Exercise) => {
    const saved = { ...value, id: value.id || makeId('exercise') }
    if (!user || !isFullAdmin) throw new Error('Solo un administrador puede gestionar el catálogo de ejercicios.')
    await saveExercise(saved, user.id)
    updateWorkspace((current) => ({ ...current, exercises: value.id ? current.exercises.map((exercise) => exercise.id === saved.id ? saved : exercise) : [...current.exercises, saved] }))
    setToast({ type: 'success', text: value.id ? 'Ejercicio actualizado.' : 'Ejercicio añadido al catálogo.' })
  }

  const importBaseCatalog = async () => {
    if (!user || !isFullAdmin) throw new Error('Solo un administrador puede importar ejercicios.')
    const missing = getMissingBaseExercises(data.exercises)
    if (!missing.length) {
      setToast({ type: 'info', text: 'Ya tienes todos los ejercicios del catálogo base.' })
      return
    }
    try {
      await saveExercises(missing, user.id)
      updateWorkspace((current) => ({ ...current, exercises: [...current.exercises, ...missing] }))
      setToast({ type: 'success', text: `Se añadieron ${missing.length} ejercicios base al catálogo compartido.` })
    } catch (reason) {
      setToast({ type: 'error', text: reason instanceof Error ? reason.message : 'No se pudo importar el catálogo base.' })
    }
  }

  const saveRoutineRecord = async (value: Routine): Promise<Routine> => {
    if (!user || !isStaff) throw new Error('Solo el equipo de entrenadores puede guardar rutinas.')
    const saved: Routine = { ...value, id: value.id || makeId('routine'), trainerId: value.trainerId || user.id }
    const alreadyExists = data.routines.some((routine) => routine.id === saved.id)
    await saveRoutine(saved)
    updateWorkspace((current) => ({
      ...current,
      routines: current.routines.some((routine) => routine.id === saved.id)
        ? current.routines.map((routine) => routine.id === saved.id ? saved : routine)
        : [saved, ...current.routines],
    }))
    setToast({ type: 'success', text: alreadyExists ? 'Rutina actualizada.' : 'Rutina guardada en el catálogo del gimnasio.' })
    return saved
  }

  const assignRoutine = async (clientId: string, routineId: string, startDate: string, endDate: string) => {
    const assignment: Assignment = { id: makeId('assignment'), clientId, routineId, startDate, endDate, active: true }
    const hasPreviousActive = data.assignments.some((item) => item.clientId === clientId && item.active)
    if (!user || !isStaff) throw new Error('Solo un administrador o entrenador puede recomendar y asignar rutinas.')
    await saveAssignment(assignment, user.id, hasPreviousActive)
    updateWorkspace((current) => ({ ...current, assignments: [...current.assignments.map((item) => item.clientId === clientId && item.active ? { ...item, active: false } : item), assignment] }))
    setToast({ type: 'success', text: 'La rutina recomendada quedó asignada al cliente.' })
  }

  const saveAndAssignRoutine = async (routine: Routine, clientId: string, startDate: string, endDate: string) => {
    const saved = await saveRoutineRecord(routine)
    await assignRoutine(clientId, saved.id, startDate, endDate)
    setToast({ type: 'success', text: 'Rutina personalizada generada y recomendada al cliente.' })
  }

  const importRoutineTemplate = async (template: BasicRoutineTemplate) => {
    try {
      const materialized = materializeRoutineTemplate(template, data.exercises)
      await saveRoutineRecord(materialized)
    } catch (reason) {
      setToast({ type: 'error', text: reason instanceof Error ? reason.message : 'No se pudo importar la plantilla.' })
    }
  }

  const assignRoutineTemplate = async (template: BasicRoutineTemplate) => {
    if (!data.clients.some((client) => client.status === 'active')) {
      setToast({ type: 'info', text: 'No hay clientes activos para asignar esta plantilla.' })
      return
    }
    try {
      const existingCopy = data.routines.find((r) => !r.archived && r.name === template.name)
      const target = existingCopy ?? await saveRoutineRecord(materializeRoutineTemplate(template, data.exercises))
      setAssignmentModal({ routineId: target.id })
    } catch (reason) {
      setToast({ type: 'error', text: reason instanceof Error ? reason.message : 'No se pudo preparar la plantilla.' })
    }
  }

  const duplicateRoutine = (routine: Routine) => {
    const copy: Routine = {
      ...structuredClone(routine),
      id: makeId('routine'),
      trainerId: user?.id ?? '',
      name: `${routine.name} · copia`,
      archived: false,
      days: routine.days.map((day) => ({
        ...day,
        id: makeId('day'),
        exercises: day.exercises.map((move) => ({ ...move, id: makeId('move') })),
      })),
    }
    void saveRoutineRecord(copy).then((saved) => setRoutineModal(saved)).catch((reason: unknown) => setToast({ type: 'error', text: reason instanceof Error ? reason.message : 'No se pudo duplicar la rutina.' }))
  }

  const toggleArchive = async (routine: Routine) => {
    const updated = { ...routine, archived: !routine.archived }
    try {
      if (!user || (!isFullAdmin && routine.trainerId !== user.id)) {
        throw new Error('No tienes permiso para archivar esta rutina.')
      }
      await updateRoutineArchive(routine.id, updated.archived)
      updateWorkspace((current) => ({ ...current, routines: current.routines.map((item) => item.id === routine.id ? updated : item) }))
      setToast({ type: 'success', text: updated.archived ? 'Rutina archivada. El historial se conserva.' : 'Rutina restaurada.' })
    } catch (reason) {
      setToast({ type: 'error', text: reason instanceof Error ? reason.message : 'No se pudo actualizar la rutina.' })
    }
  }

  const completeWorkout = async (day: RoutineDay, comments: string, entries: WorkoutEntry[], sourceRoutine: Routine, isBasicTemplate: boolean) => {
    if (!activeClient || activeClient.membershipStatus !== 'active') {
      throw new Error('Necesitas una membresía activa para registrar entrenamientos.')
    }
    if (!isBasicTemplate && !activeAssignment) {
      throw new Error('No se encontró una rutina activa asignada.')
    }
    const log: WorkoutLog = {
      id: makeId('log'),
      clientId: activeClient.id,
      assignmentId: isBasicTemplate ? '' : (activeAssignment?.id ?? ''),
      routineDayId: isBasicTemplate ? '' : day.id,
      routineDayTitle: isBasicTemplate ? `${sourceRoutine.name} · ${day.title}` : day.title,
      routineDayFocus: day.focus,
      completedAt: new Date().toISOString(),
      comments,
      entries: entries.map((entry) => {
        const move = day.exercises.find((item) => item.id === entry.exerciseId)
        return {
          ...entry,
          exerciseName: entry.exerciseName ?? move?.name,
          muscleGroup: entry.muscleGroup ?? move?.muscleGroup,
          equipment: entry.equipment ?? move?.equipment,
        }
      }),
    }
    await saveWorkout(log)
    updateWorkspace((current) => ({ ...current, logs: [log, ...current.logs] }))
    setToast({ type: 'success', text: '¡Sesión completada! Tu progreso quedó guardado.' })
  }

  const openAssignForRoutine = (routine: Routine) => {
    if (!data.clients.some((client) => client.status === 'active')) {
      setToast({ type: 'info', text: 'No hay clientes activos para asignar esta rutina.' })
      return
    }
    setAssignmentModal({ routineId: routine.id })
  }

  const setCurrentView = (next: View) => {
    setView(next)
    setMobileMenuOpen(false)
  }

  if (isSupabaseConfigured && !authReady) return <div className="loading-screen"><div className="loading-brand"><img src="/my-fit-gym-logo.svg" alt="MY FIT GYM" /></div><div className="loading-spinner" /><p>Conectando tu espacio…</p></div>
  if (!user || authLoading) return <LoginView onSignIn={handleSignIn} loading={authLoading} error={authError} configured={isSupabaseConfigured} />
  if (activation) return <ActivateAccount onActivate={async (password) => {
    await setPassword(password)
    const url = new URL(window.location.href)
    url.searchParams.delete('activation')
    window.history.replaceState(null, '', url.pathname + url.search + url.hash)
    setActivation(false)
  }} />
  if (workspaceLoading || loadedUserId !== user.id) return <div className="loading-screen"><div className="loading-brand"><img src="/my-fit-gym-logo.svg" alt="MY FIT GYM" /></div><div className="loading-spinner" /><p>Cargando tu entrenamiento…</p></div>
  if (workspaceError || !profile) return <main className="loading-screen"><div className="workspace-error"><div className="inline-error" role="alert">{workspaceError || 'No se pudo cargar tu perfil.'}</div><Button variant="secondary" onClick={() => window.location.reload()}>Volver a intentar</Button><Button variant="ghost" onClick={() => void handleSignOut()}>Cerrar sesión</Button></div></main>
  if (mustChangePassword) return <ChangeTemporaryPassword onSignOut={signOut} onChange={async (current, password) => {
    await changeTemporaryPassword(current, password)
    setWorkspaceLoading(true)
    setWorkspaceVersion((version) => version + 1)
  }} />

  const clientMode = currentRole === 'client'
  const staffNavigation = [
    { id: 'dashboard' as const, label: 'Inicio', icon: LayoutDashboard },
    { id: 'clients' as const, label: 'Clientes', icon: Users },
    { id: 'routines' as const, label: 'Rutinas', icon: ClipboardList },
    { id: 'exercises' as const, label: 'Ejercicios', icon: Dumbbell },
    ...(isFullAdmin ? [{ id: 'staff' as const, label: 'Equipo', icon: ShieldCheck }] : []),
  ]
  const visibleNav = clientMode ? [{ id: 'portal' as const, label: 'Mi entrenamiento', icon: Activity }] : staffNavigation
  const title = clientMode ? 'Mi entrenamiento' : staffNavigation.find((item) => item.id === view)?.label ?? 'Inicio'
  const profileName = profile?.fullName || user.email?.split('@')[0] || 'Usuario'
  const roleLabel = clientMode
    ? 'Cliente'
    : isSuperAdmin
      ? 'Admin General'
      : isFullAdmin
        ? 'Administrador'
        : 'Entrenador · Básico'

  const getRoutineName = (clientId: string) => {
    const today = localTodayISO()
    const assigned = data.assignments.filter((item) => item.clientId === clientId && item.active && item.startDate <= today && item.endDate >= today).sort((a, b) => b.startDate.localeCompare(a.startDate))[0]
    return data.routines.find((routine) => routine.id === assigned?.routineId)?.name ?? ''
  }

  return <div className={`app-shell ${clientMode ? 'client-shell' : ''}`}>
    <aside className={`sidebar ${mobileMenuOpen ? 'mobile-open' : ''}`}>
      <a className="brand brand-logo" href="#" onClick={(event) => { event.preventDefault(); setCurrentView(clientMode ? 'portal' : 'dashboard') }}><img src="/my-fit-gym-logo.svg" alt="MY FIT GYM" /></a>
      <div className="workspace-chip"><span className="workspace-avatar"><Sparkles size={14} /></span><div><strong>MY FIT GYM</strong><small>{clientMode ? 'Portal personal' : `${roleLabel} · Compartido`}</small></div></div>
      <div className="nav-section-label">{clientMode ? 'TU ESPACIO' : 'GIMNASIO COMPARTIDO'}</div>
      <nav className="main-nav" aria-label="Navegación principal">{visibleNav.map((item) => {
        const Icon = item.icon
        const active = clientMode ? view === 'portal' : view === item.id
        return <button key={item.id} className={`nav-item ${active ? 'active' : ''}`} onClick={() => setCurrentView(item.id)}><Icon size={18} strokeWidth={1.8} /><span>{item.label}</span>{item.id === 'clients' && <span className="nav-count">{data.clients.filter((client) => client.status === 'active').length}</span>}{active && <span className="nav-active-mark" />}</button>
      })}</nav>
      {!clientMode && <div className="sidebar-bottom"><div className="coach-card"><div className="coach-illustration"><Dumbbell size={19} /><span>✦</span></div><strong>{isCoach ? 'Modo Entrenador Básico' : 'Equipo sincronizado'}</strong><p>{isCoach ? 'Consulta clientes del gimnasio y recomiéndales planes a su medida.' : 'Todos los entrenadores ven el mismo padrón y estado de suscripciones.'}</p><span className="coach-card-foot">{roleLabel.toUpperCase()}</span></div><div className="sidebar-divider" /></div>}
      <div className="sidebar-profile"><Avatar name={profileName} size="small" /><div className="sidebar-profile-info"><strong>{profileName}</strong><span>{roleLabel}</span></div><button className="icon-button sidebar-logout" title="Cerrar sesión" aria-label="Cerrar sesión" onClick={handleSignOut} disabled={signingOut}><LogOut size={16} /></button></div>
    </aside>
    {mobileMenuOpen && <button className="mobile-backdrop" aria-label="Cerrar menú" onClick={() => setMobileMenuOpen(false)} />}
    <div className="main-area">
      <header className="topbar"><div className="topbar-left">{!clientMode && <button className="mobile-menu-button icon-button" aria-label="Abrir menú" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>{mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}</button>}{clientMode && <img className="mobile-client-logo" src="/my-fit-gym-logo.svg" alt="MY FIT GYM" />}<span className="breadcrumb-root">Espacio</span><span className="breadcrumb-slash">/</span><span className="breadcrumb-current">{title}</span></div><div className="topbar-right">
        <span className="secure-tag"><span /> {roleLabel.toUpperCase()}</span>
        <span className="topbar-divider" /><span className="topbar-avatar" aria-label={profileName}><Avatar name={profileName} size="small" /></span>
        {clientMode && <button className="icon-button mobile-client-logout" title="Cerrar sesión" aria-label="Cerrar sesión" onClick={handleSignOut} disabled={signingOut}><LogOut size={18} /></button>}
      </div></header>
      <main className="content-area">
        {clientMode ? <ClientPortal client={activeClient} assignment={activeAssignment} routine={activeRoutine} logs={data.logs} onComplete={completeWorkout} /> :
          view === 'dashboard' ? <DashboardView clients={data.clients} routines={data.routines} logs={data.logs} readOnlyClients={isCoach} onAddClient={() => setClientModal('new')} onAddRoutine={() => setRoutineModal('new')} onAutoGenerateRoutine={() => setAutoRoutineModal({})} onManageClients={() => setCurrentView('clients')} /> :
          view === 'clients' ? <ClientsView clients={data.clients} getRoutineName={getRoutineName} readOnlyManage={isCoach} onAdd={() => setClientModal('new')} onEdit={(client) => setClientModal(client)} onDelete={(client) => setClientToDelete(client)} onAssign={(client) => setAssignmentModal({ client })} onAutoGenerate={(client) => setAutoRoutineModal({ client })} onSaveRecommendation={saveRecommendationForClient} onCreateAccount={setAccountClient} /> :
          view === 'routines' ? <RoutinesView routines={data.routines} currentUserId={user.id} isFullAdmin={isFullAdmin} onAdd={() => setRoutineModal('new')} onAutoGenerate={() => setAutoRoutineModal({})} onImportTemplate={importRoutineTemplate} onAssignTemplate={assignRoutineTemplate} onEdit={(routine) => setRoutineModal(routine)} onAssign={openAssignForRoutine} onDuplicate={duplicateRoutine} onArchive={(routine) => void toggleArchive(routine)} /> :
          view === 'staff' && isFullAdmin ? <StaffView staff={staff} currentUserEmail={user.email ?? ''} onCreateCoach={handleCreateCoach} onDeleteCoach={handleDeleteCoach} /> :
          <ExercisesView exercises={data.exercises} readOnly={isCoach} onAdd={() => setExerciseModal('new')} onEdit={(exercise) => setExerciseModal(exercise)} onImportBase={importBaseCatalog} />}
      </main>
    </div>
    {!clientMode && <nav className="mobile-bottom-nav" aria-label="Navegación rápida">{staffNavigation.map((item) => {
      const Icon = item.icon
      return <button key={item.id} className={view === item.id ? 'active' : ''} onClick={() => setCurrentView(item.id)}><Icon size={18} /><span>{item.label}</span></button>
    })}</nav>}
    {clientModal && isFullAdmin && <ClientFormModal client={clientModal === 'new' ? null : clientModal} onClose={() => setClientModal(null)} onSave={saveClientRecord} onRequestDelete={(client) => setClientToDelete(client)} />}
    {clientToDelete && isFullAdmin && <DeleteClientModal client={clientToDelete} onClose={() => setClientToDelete(null)} onConfirm={deleteClientRecord} />}
    {accountClient && isFullAdmin && <ManualAccountModal client={accountClient} onClose={() => setAccountClient(null)} onCreate={async (password) => {
      await createClientAccount(accountClient.id, password)
      updateWorkspace((current) => ({ ...current, clients: current.clients.map((client) => client.id === accountClient.id ? { ...client, hasAccount: true } : client) }))
      setToast({ type: 'success', text: 'Acceso creado. Entrega la contraseña temporal por un canal privado.' })
    }} />}
    {exerciseModal && isFullAdmin && <ExerciseFormModal exercise={exerciseModal === 'new' ? null : exerciseModal} onClose={() => setExerciseModal(null)} onSave={saveExerciseRecord} />}
    {routineModal && <RoutineFormModal routine={routineModal === 'new' ? null : routineModal} exercises={data.exercises} onClose={() => setRoutineModal(null)} onSave={async (value) => { await saveRoutineRecord(value) }} />}
    {autoRoutineModal && <AutoRoutineModal clients={data.clients} initialClient={autoRoutineModal.client} exercises={data.exercises} onClose={() => setAutoRoutineModal(null)} onSaveRoutine={async (value) => { await saveRoutineRecord(value) }} onSaveAndAssign={saveAndAssignRoutine} onOpenInEditor={(routine) => setRoutineModal(routine)} />}
    {assignmentModal && <AssignmentModal client={assignmentModal.client} clients={data.clients} initialRoutineId={assignmentModal.routineId} routines={data.routines} onClose={() => setAssignmentModal(null)} onSave={assignRoutine} />}
    {toast && <div className={`toast toast-${toast.type}`} role="status"><span>{toast.type === 'success' ? <Check size={16} /> : toast.type === 'error' ? <X size={16} /> : <Sparkles size={16} />}</span><p>{toast.text}</p><button aria-label="Cerrar aviso" onClick={() => setToast(null)}><X size={15} /></button></div>}
  </div>
}
