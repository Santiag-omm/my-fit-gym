import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
}
const respond = (status: number, error: string) => new Response(JSON.stringify({ error }), { status, headers })

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers })
  if (request.method !== 'POST') return respond(405, 'Método no permitido.')
  const url = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !anonKey || !serviceKey) return respond(500, 'Falta configurar la función de cuentas.')
  const authorization = request.headers.get('Authorization')
  if (!authorization) return respond(401, 'Inicia sesión para crear una cuenta.')
  const caller = createClient(url, anonKey, { global: { headers: { Authorization: authorization } } })
  const { data: userData, error: userError } = await caller.auth.getUser()
  if (userError || !userData.user) return respond(401, 'La sesión no es válida.')
  if (userData.user.app_metadata.password_change_required === true) return respond(403, 'Cambia tu contraseña antes de continuar.')
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: trainer, error: trainerError } = await admin.from('profiles').select('role').eq('id', userData.user.id).single()
  if (trainerError || trainer?.role !== 'trainer') return respond(403, 'Solo un administrador puede crear cuentas.')

  let body: { clientId?: unknown; password?: unknown }
  try { body = await request.json() } catch { return respond(400, 'La solicitud no tiene un formato válido.') }
  if (typeof body.clientId !== 'string' || typeof body.password !== 'string' || body.password.length < 12 || body.password.length > 72) {
    return respond(400, 'Selecciona un cliente y una contraseña de 12 a 72 caracteres.')
  }
  const { data: client, error: clientError } = await admin.from('clients')
    .select('id, name, email, profile_id, membership').eq('id', body.clientId).eq('trainer_id', userData.user.id).single()
  if (clientError || !client) return respond(404, 'No se encontró el cliente.')
  if (client.profile_id) return respond(409, 'El cliente ya tiene una cuenta vinculada.')
  if (!client.email) return respond(400, 'Añade un correo al cliente antes de crear su cuenta.')

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: client.email, password: body.password, email_confirm: true,
    user_metadata: { full_name: client.name, membership: client.membership ?? 'premium' },
    app_metadata: { password_change_required: true },
  })
  if (createError || !created.user) {
    const msg = createError?.message ?? 'No se pudo crear la cuenta.'
    if (/already.*registered|already exists/i.test(msg)) {
      return respond(409, 'Ya existe un usuario con ese correo en Supabase (Authentication → Users). Elimínalo o usa otro correo.')
    }
    return respond(400, msg)
  }
  const { data: linked, error: linkError } = await admin.from('clients').update({ profile_id: created.user.id })
    .eq('id', client.id).eq('trainer_id', userData.user.id).is('profile_id', null).select('id').maybeSingle()
  if (linkError || !linked) {
    return respond(500, 'La cuenta se creó pero no se pudo vincular. Revisa Authentication → Users y el cliente antes de volver a intentarlo.')
  }
  return new Response(JSON.stringify({ message: 'Cuenta creada.' }), { status: 200, headers })
})
