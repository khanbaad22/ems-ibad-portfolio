import 'server-only'

import { createClient as createSupabaseAdminClient, type SupabaseClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { createClient as createServerClient } from '@/lib/supabase/server'

export type DemoRole = 'admin' | 'employee'

type DemoContext = {
  ok: true
  sessionId: string
  role: DemoRole
  employeeId: string | null
  supabaseAdmin: SupabaseClient
}

type DemoContextError = {
  ok: false
  status: number
  error: string
}

export async function getDemoContext(): Promise<DemoContext | DemoContextError> {
  const cookieStore = await cookies()
  const sessionId = cookieStore.get('demo_session_id')?.value
  if (!sessionId) {
    return { ok: false, status: 401, error: 'Your demo session has expired. Start a new demo session.' }
  }

  const supabase = await createServerClient()
  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (userError || !user) {
    return { ok: false, status: 401, error: 'Sign in with a demo account to continue.' }
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role, employee_id')
    .eq('user_id', user.id)
    .maybeSingle()

  if (profileError) {
    return { ok: false, status: 500, error: profileError.message }
  }
  if (!profile || (profile.role !== 'admin' && profile.role !== 'employee')) {
    return { ok: false, status: 403, error: 'Your account has no assigned application role.' }
  }

  const demoRole = cookieStore.get('demo_role')?.value
  if (demoRole !== profile.role) {
    return { ok: false, status: 403, error: 'The demo session role does not match your account.' }
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceRoleKey) {
    return { ok: false, status: 500, error: 'Demo data access is not configured on the server.' }
  }

  return {
    ok: true,
    sessionId,
    role: profile.role,
    employeeId: profile.employee_id,
    supabaseAdmin: createSupabaseAdminClient(supabaseUrl, serviceRoleKey),
  }
}

export async function getSessionEmployee(
  context: Extract<DemoContext, { ok: true }>
) {
  if (!context.employeeId) {
    return { data: null, error: null }
  }

  const { data: seedEmployee, error: seedError } = await context.supabaseAdmin
    .from('employees')
    .select('email')
    .eq('id', context.employeeId)
    .is('demo_session_id', null)
    .maybeSingle()

  if (seedError || !seedEmployee) {
    return { data: null, error: seedError }
  }

  return context.supabaseAdmin
    .from('employees')
    .select('id, full_name, email, department, role, status, hire_date')
    .eq('email', seedEmployee.email)
    .eq('demo_session_id', context.sessionId)
    .maybeSingle()
}
