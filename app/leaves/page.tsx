import LeavesPage from './leaves-client'
import { cookies } from 'next/headers'

export const instant = false

export default async function LeavesRoute() {
  const cookieStore = await cookies()
  const sessionId = cookieStore.get('demo_session_id')?.value ?? null
  return <LeavesPage demoSessionId={sessionId} />
}
