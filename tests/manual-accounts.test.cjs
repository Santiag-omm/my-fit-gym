const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { stripTypeScriptTypes } = require('node:module')

function handlerFor(name, createClient) {
  const filename = path.join(__dirname, '..', 'supabase', 'functions', name, 'index.ts')
  const source = stripTypeScriptTypes(fs.readFileSync(filename, 'utf8').replace(/^import .*$/m, ''))
  let handler
  const env = { SUPABASE_URL: 'https://example.test', SUPABASE_ANON_KEY: 'public', SUPABASE_SERVICE_ROLE_KEY: 'service' }
  vm.runInNewContext(source, {
    createClient, Request, Response, JSON, URL,
    Deno: { env: { get: (name) => env[name] }, serve: (fn) => { handler = fn } },
  })
  return handler
}

function request(body, token = 'Bearer valid') {
  return new Request('https://example.test', {
    method: 'POST', headers: { Authorization: token, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

function createAccountMocks({ role = 'trainer', email = 'trainer@gym.com', linked = false, pending = false } = {}) {
  const calls = []
  const caller = { auth: { getUser: async () => ({ data: { user: { id: 'trainer-1', email, app_metadata: { password_change_required: pending } } } }) } }
  const admin = {
    auth: { admin: { createUser: async (attributes) => {
      calls.push(['create', attributes])
      return { data: { user: { id: 'new-user' } }, error: null }
    } } },
    from(table) {
      const filters = []
      const chain = {
        select() { return chain },
        eq(field, value) { filters.push([field, value]); return chain },
        is(field, value) { filters.push([field, value]); return chain },
        update(value) { calls.push(['link', value, filters]); return chain },
        async upsert(value) { calls.push(['upsertProfile', value]); return { error: null } },
        async single() {
          if (table === 'profiles') return { data: { role }, error: null }
          calls.push(['clientFilters', filters])
          return { data: { id: 'client-1', name: 'Cliente', email: 'client@example.test', profile_id: linked ? 'existing' : null, membership: 'premium' }, error: null }
        },
        async maybeSingle() { return { data: { id: 'client-1' }, error: null } },
      }
      return chain
    },
  }
  return { calls, createClient: (_url, key) => key === 'service' ? admin : caller }
}

test('only a full administrator (not client or basic coach) can create a client account', async () => {
  for (const deniedRole of ['client', 'coach']) {
    const mocks = createAccountMocks({ role: deniedRole })
    const result = await handlerFor('create-client-account', mocks.createClient)(request({ clientId: 'client-1', password: 'a secure password' }))
    assert.equal(result.status, 403)
    assert.equal(mocks.calls.length, 0)
  }
})

test('account creation requires a temporary password on shared gym clients', async () => {
  const mocks = createAccountMocks()
  const handler = handlerFor('create-client-account', mocks.createClient)
  assert.equal((await handler(request({ clientId: 'client-1', password: 'short' }))).status, 400)
  assert.equal((await handler(request({ clientId: 'client-1', password: 'a secure password' }))).status, 200)
  const creation = mocks.calls.find((call) => call[0] === 'create')[1]
  assert.equal(creation.app_metadata.password_change_required, true)
  assert.equal(creation.email_confirm, true)
  assert.ok(mocks.calls.find((call) => call[0] === 'clientFilters')[1].some(([field, value]) => field === 'id' && value === 'client-1'))
})

test('only admingeneral@gym.com can create basic coach accounts', async () => {
  const otherTrainer = createAccountMocks({ role: 'trainer', email: 'other@gym.com' })
  assert.equal(
    (await handlerFor('create-staff-account', otherTrainer.createClient)(
      request({ fullName: 'Coach Uno', email: 'coach1@gym.com', password: 'a secure password' }),
    )).status,
    403,
  )

  const superAdmin = createAccountMocks({ role: 'trainer', email: 'admingeneral@gym.com' })
  assert.equal(
    (await handlerFor('create-staff-account', superAdmin.createClient)(
      request({ fullName: 'Coach Uno', email: 'coach1@gym.com', password: 'a secure password' }),
    )).status,
    200,
  )
  const profileUpsert = superAdmin.calls.find((call) => call[0] === 'upsertProfile')[1]
  assert.equal(profileUpsert.role, 'coach')
})

test('a linked client cannot receive a second account', async () => {
  const mocks = createAccountMocks({ linked: true })
  const result = await handlerFor('create-client-account', mocks.createClient)(request({ clientId: 'client-1', password: 'a secure password' }))
  assert.equal(result.status, 409)
  assert.equal(mocks.calls.some((call) => call[0] === 'create'), false)
})

function passwordMocks({ valid = true } = {}) {
  const calls = []
  const caller = { auth: { getUser: async () => ({ data: { user: { id: 'user-1', email: 'client@example.test', app_metadata: { password_change_required: true } } } }) } }
  const verifier = { auth: { signInWithPassword: async () => ({ data: { user: valid ? { id: 'user-1' } : null }, error: valid ? null : { message: 'invalid' } }) } }
  const admin = { auth: { admin: { updateUserById: async (_id, attributes) => { calls.push(attributes); return { error: null } } } } }
  return { calls, createClient: (_url, key, options) => key === 'service' ? admin : options?.global ? caller : verifier }
}

test('changing a temporary password requires the current password and a different replacement', async () => {
  const mocks = passwordMocks({ valid: false })
  const handler = handlerFor('change-temporary-password', mocks.createClient)
  assert.equal((await handler(request({ currentPassword: 'a secure password', newPassword: 'a secure password' }))).status, 400)
  assert.equal((await handler(request({ currentPassword: 'wrong', newPassword: 'different password' }))).status, 400)
  assert.equal(mocks.calls.length, 0)
})

test('successful password change clears the required flag only after updating the password', async () => {
  const mocks = passwordMocks()
  const result = await handlerFor('change-temporary-password', mocks.createClient)(request({ currentPassword: 'a secure password', newPassword: 'different password' }))
  assert.equal(result.status, 200)
  assert.equal(mocks.calls[0].password, 'different password')
  assert.equal(mocks.calls[1].app_metadata.password_change_required, false)
})
