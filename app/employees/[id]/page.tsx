import { notFound } from 'next/navigation'
import { requireUser } from '@/lib/supabase/auth'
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

  return <EmployeeProfile employeeId={id} isAdmin={role === 'admin'} />
}
