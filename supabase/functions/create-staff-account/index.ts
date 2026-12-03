import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
}
const respond = (status: number, error: string) => new Response(JSON.stringify({ error }), { status, headers })

const SUPER_ADMIN_EMAIL = 'admingeneral@gym.com'

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers })
  if (request.method !== 'POST') return respond(405, 'Método no permitido.')

  const url = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !anonKey || !serviceKey) return respond(500, 'Falta configurar la función de cuentas de equipo.')

  const authorization = request.headers.get('Authorization')
  if (!authorization) return respond(401, 'Inicia sesión como administrador general.')

  const caller = createClient(url, anonKey, { global: { headers: { Authorization: authorization } } })
  const { data: userData, error: userError } = await caller.auth.getUser()
  if (userError || !userData.user) return respond(401, 'La sesión no es válida.')
  if (userData.user.app_metadata.password_change_required === true) {
    return respond(403, 'Cambia tu contraseña antes de continuar.')
  }

  const callerEmail = (userData.user.email ?? '').trim().toLowerCase()
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: callerProfile, error: profileErr } = await admin
    .from('profiles')
    .select('role')
    .eq('id', userData.user.id)
    .single()

  if (profileErr || callerProfile?.role !== 'trainer' || callerEmail !== SUPER_ADMIN_EMAIL) {
    return respond(403, `Solo el Administrador General (${SUPER_ADMIN_EMAIL}) puede crear cuentas de entrenador básico.`)
  }

  let body: { fullName?: unknown; email?: unknown; password?: unknown }
  try {
    body = await request.json()
  } catch {
    return respond(400, 'La solicitud no tiene un formato válido.')
  }

  const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : ''
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body.password === 'string' ? body.password : ''

  if (fullName.length < 2 || !email.includes('@') || password.length < 12 || password.length > 72) {
    return respond(400, 'Ingresa nombre completo, correo válido y una contraseña temporal de 12 a 72 caracteres.')
  }
  if (email === SUPER_ADMIN_EMAIL) {
    return respond(400, 'Ese correo corresponde al Administrador General.')
  }

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
    app_metadata: { password_change_required: true },
  })
  if (createError || !created.user) {
    const msg = createError?.message ?? 'No se pudo crear la cuenta del entrenador.'
    if (/already.*registered|already exists/i.test(msg)) {
      return respond(409, 'Ya existe un usuario registrado con ese correo electrónico.')
    }
    return respond(400, msg)
  }

  const { error: roleError } = await admin.from('profiles').upsert({
    id: created.user.id,
    full_name: fullName,
    role: 'coach',
  })
  if (roleError) {
    return respond(500, `El usuario se creó, pero no se pudo asignar el rol básico (ejecuta la migración 20261202): ${roleError.message}`)
  }

  return new Response(JSON.stringify({ id: created.user.id, message: 'Entrenador básico creado.' }), { status: 200, headers })
})
