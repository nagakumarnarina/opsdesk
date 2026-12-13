import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

type CreateUserBody = {
  full_name?: unknown
  username_or_email?: unknown
  password?: unknown
  is_superuser?: unknown
  modules?: unknown
  companies?: unknown
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  })
}

function normalizeIdentifier(input: string) {
  const normalized = input.trim().toLowerCase()
  return normalized.includes('@') ? normalized : `${normalized}@opsdesk.local`
}

function toStringArray(value: unknown, fallback: string[]): string[] {
  if (!Array.isArray(value)) {
    return fallback
  }

  const values = value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean)

  return values.length > 0 ? values : fallback
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

  if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceRoleKey) {
    return jsonResponse(
      { error: 'Supabase environment variables are not configured.' },
      500,
    )
  }

  const authHeader = req.headers.get('Authorization')

  if (!authHeader) {
    return jsonResponse({ error: 'Missing Authorization header.' }, 401)
  }

  const token = authHeader.replace(/^Bearer\s+/i, '').trim()

  if (!token) {
    return jsonResponse({ error: 'Invalid Authorization header.' }, 401)
  }

  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })

  const { data: authData, error: authError } = await userClient.auth.getUser(token)

  if (authError || !authData.user) {
    return jsonResponse({ error: 'Invalid or expired session.' }, 401)
  }

  const adminClient = createClient(supabaseUrl, supabaseServiceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })

  const { data: callerProfile, error: callerProfileError } = await adminClient
    .from('user_profiles')
    .select('is_superuser, is_active')
    .eq('id', authData.user.id)
    .maybeSingle()

  if (callerProfileError) {
    console.error('create-user: caller profile lookup failed', callerProfileError)
    return jsonResponse({ error: 'Unable to verify the caller profile.' }, 500)
  }

  if (!callerProfile?.is_superuser || !callerProfile?.is_active) {
    return jsonResponse({ error: 'Only an active superuser can create users.' }, 403)
  }

  let body: CreateUserBody

  try {
    body = await req.json()
  } catch {
    return jsonResponse({ error: 'Invalid JSON body.' }, 400)
  }

  const fullName = typeof body.full_name === 'string' ? body.full_name.trim() : ''
  const rawIdentifier =
    typeof body.username_or_email === 'string' ? body.username_or_email.trim() : ''
  const password = typeof body.password === 'string' ? body.password : ''
  const isSuperuser = body.is_superuser === true
  const modules = toStringArray(body.modules, ['payroll'])
  const companies = toStringArray(body.companies, ['ALL'])

  if (!fullName) {
    return jsonResponse({ error: 'Full name is required.' }, 400)
  }

  if (!rawIdentifier) {
    return jsonResponse({ error: 'Username or email is required.' }, 400)
  }

  if (password.length < 6) {
    return jsonResponse({ error: 'Password must be at least 6 characters.' }, 400)
  }

  const email = normalizeIdentifier(rawIdentifier)

  const { data: createdUser, error: createUserError } =
    await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: fullName,
      },
    })

  if (createUserError || !createdUser.user) {
    console.error('create-user: auth user creation failed', createUserError)

    const status = createUserError?.code === 'email_exists' ? 409 : 400

    return jsonResponse(
      { error: createUserError?.message || 'Unable to create the Auth user.' },
      status,
    )
  }

  const { data: profile, error: profileError } = await adminClient
    .from('user_profiles')
    .insert({
      id: createdUser.user.id,
      full_name: fullName,
      email,
      is_superuser: isSuperuser,
      modules,
      companies,
      is_active: true,
    })
    .select()
    .single()

  if (profileError) {
    console.error('create-user: profile insert failed; cleaning up Auth user', profileError)

    const { error: cleanupError } = await adminClient.auth.admin.deleteUser(
      createdUser.user.id,
    )

    if (cleanupError) {
      console.error('create-user: Auth user cleanup failed', cleanupError)
      return jsonResponse(
        {
          error:
            'Profile creation failed and the Auth user could not be cleaned up. Remove the Auth user manually and try again.',
        },
        500,
      )
    }

    return jsonResponse(
      {
        error: `Profile creation failed. The Auth user was removed. ${profileError.message}`,
      },
      500,
    )
  }

  return jsonResponse(profile, 201)
})
