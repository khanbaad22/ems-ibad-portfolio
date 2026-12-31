import EmployeesPage from './employees-client'
import { requireUser } from '@/lib/supabase/auth'
import { cookies } from 'next/headers'

export const instant = false

export default async function EmployeesRoute() {
  await requireUser('admin')
  const cookieStore = await cookies()
  const sessionId = cookieStore.get('demo_session_id')?.value ?? null
  return <EmployeesPage demoSessionId={sessionId} />
}
