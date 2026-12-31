import EmployeesPage from './employees-client'
import { requireUser } from '@/lib/supabase/auth'

export default async function EmployeesRoute() {
  await requireUser('admin')
  return <EmployeesPage />
}
