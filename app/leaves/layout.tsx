import { requireUser } from '@/lib/supabase/auth'

export const instant = false

export default async function LeavesLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  await requireUser()
  return children
}
