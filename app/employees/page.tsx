import EmployeesPage from './employees-client'
import { requireUser } from '@/lib/supabase/auth'

export const instant = false

export default async function EmployeesRoute() {
  await requireUser('admin')
  return <EmployeesPage />
}
