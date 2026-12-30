import 'server-only'

import { io } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export type AppRole = 'admin' | 'employee'

export async function requireUser(requiredRole?: AppRole) {
  await io()
  const supabase = await createClient()
  const { data: { user }, error: userError } = await supabase.auth.getUser()

  if (userError) {
    throw new Error(`Unable to verify your sign-in: ${userError.message}`)
  }

  if (!user) {
    redirect('/login')
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role, employee_id')
    .eq('user_id', user.id)
    .maybeSingle()

  if (profileError) {
    throw new Error(`Unable to load your account role: ${profileError.message}`)
  }

  if (
    !profile ||
    (profile.role !== 'admin' && profile.role !== 'employee')
  ) {
    redirect('/login')
  }

  if (requiredRole && profile.role !== requiredRole) {
    redirect(profile.role === 'admin' ? '/' : '/leaves')
  }

  return {
    supabase,
    user,
    role: profile.role as AppRole,
    employeeId: typeof profile.employee_id === 'string' ? profile.employee_id : null,
  }
}
