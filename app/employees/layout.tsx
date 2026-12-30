import { requireUser } from '@/lib/supabase/auth'

export const instant = false

export default async function EmployeesLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  await requireUser()
  return children
}
