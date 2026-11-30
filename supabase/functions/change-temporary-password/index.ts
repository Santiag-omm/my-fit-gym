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
  if (!url || !anonKey || !serviceKey) return respond(500, 'Falta configurar la función de contraseñas.')
  const authorization = request.headers.get('Authorization')
  if (!authorization) return respond(401, 'Inicia sesión para cambiar la contraseña.')
  const caller = createClient(url, anonKey, { global: { headers: { Authorization: authorization } } })
  const { data: current, error: userError } = await caller.auth.getUser()
  if (userError || !current.user?.email) return respond(401, 'La sesión no es válida.')
  if (current.user.app_metadata.password_change_required !== true) return respond(400, 'La cuenta no requiere este cambio.')
  let body: { currentPassword?: unknown; newPassword?: unknown }
  try { body = await request.json() } catch { return respond(400, 'La solicitud no tiene un formato válido.') }
  if (typeof body.currentPassword !== 'string' || typeof body.newPassword !== 'string'
    || body.newPassword.length < 12 || body.newPassword.length > 72 || body.currentPassword === body.newPassword) {
    return respond(400, 'Elige una contraseña distinta de 12 a 72 caracteres.')
  }
  const verifier = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: verified, error: verifyError } = await verifier.auth.signInWithPassword({
    email: current.user.email, password: body.currentPassword,
  })
  if (verifyError || verified.user?.id !== current.user.id) return respond(400, 'La contraseña actual no es correcta.')
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { error: updateError } = await admin.auth.admin.updateUserById(current.user.id, { password: body.newPassword })
  if (updateError) return respond(400, updateError.message)
  const { error: flagError } = await admin.auth.admin.updateUserById(current.user.id, {
    app_metadata: { ...current.user.app_metadata, password_change_required: false },
  })
  if (flagError) return respond(500, 'La contraseña cambió, pero no se completó la activación. Vuelve a intentarlo usando la nueva contraseña como actual.')
  return new Response(JSON.stringify({ message: 'Contraseña actualizada.' }), { status: 200, headers })
})
