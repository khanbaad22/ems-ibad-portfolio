import { notFound } from 'next/navigation'
import { requireUser } from '@/lib/supabase/auth'
import { cookies } from 'next/headers'
import EmployeeProfile from './employee-profile'

export const instant = false

export default async function EmployeeProfileRoute({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id)) {
    notFound()
  }

  const { role, employeeId } = await requireUser()
  if (role === 'employee' && employeeId !== id) {
    notFound()
  }

  const cookieStore = await cookies()
  const sessionId = cookieStore.get('demo_session_id')?.value ?? ''
  return <EmployeeProfile employeeId={id} isAdmin={role === 'admin'} demoSessionId={sessionId} />
}
