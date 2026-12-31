import { requireUser } from '@/lib/supabase/auth'
import { cookies } from 'next/headers'
import { Users, CalendarClock, CheckCircle2, ClipboardList } from 'lucide-react'

export const instant = false

const actionLabels: Record<string, string> = {
  ADDED_EMPLOYEE: 'Employee added',
  UPDATED_EMPLOYEE: 'Employee updated',
  REQUESTED_LEAVE: 'Time-off requested',
  APPROVED_LEAVE: 'Time-off approved',
  REJECTED_LEAVE: 'Time-off declined',
}

const leaveTypeLabels: Record<string, string> = {
  annual: 'Annual leave',
  sick: 'Sick leave',
  casual: 'Casual leave',
}

function formatAction(action: string) {
  return actionLabels[action]
    ?? action.toLowerCase().replaceAll('_', ' ').replace(/^\w/, (letter) => letter.toUpperCase())
}

function formatActivityDetails(details: string) {
  const decision = details.match(/^(?:approved|rejected)\s+(annual|sick|casual)\s+leave\s+for\s+(.+)$/i)
  if (decision) {
    return `${leaveTypeLabels[decision[1].toLowerCase()]} for ${decision[2]}`
  }

  const request = details.match(/^(annual|sick|casual)\s+leave\b/i)
  if (request) {
    return `${leaveTypeLabels[request[1].toLowerCase()]}${details.slice(request[0].length)}`
  }

  return details
}

export default async function DashboardPage() {
  const { supabase } = await requireUser('admin')
  const cookieStore = await cookies()
  const sessionId = cookieStore.get('demo_session_id')?.value ?? ''

  // Fetch counts and latest audit logs in parallel
  const [
    { count: totalEmployees },
    { count: onLeaveCount },
    { count: pendingLeaves },
    { data: auditLogs },
  ] = await Promise.all([
    supabase
      .from('employees')
      .select('*', { count: 'exact', head: true })
      .eq('demo_session_id', sessionId),
    supabase
      .from('employees')
      .select('*', { count: 'exact', head: true })
      .eq('demo_session_id', sessionId)
      .eq('status', 'on_leave'),
    supabase
      .from('leave_requests')
      .select('*', { count: 'exact', head: true })
      .eq('demo_session_id', sessionId)
      .eq('status', 'pending'),
    supabase
      .from('audit_logs')
      .select('*')
      .eq('demo_session_id', sessionId)
      .order('created_at', { ascending: false })
      .limit(5),
  ])

  return (
    <main className="min-h-screen bg-slate-50 px-5 py-8 text-slate-900 sm:px-8 md:py-10">
      <div className="mx-auto max-w-7xl space-y-8">
        <header>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-700">
            People operations
          </p>
          <h1 className="text-3xl font-bold tracking-tight">
            Workforce overview
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Monitor workforce headcount, current absences, and time-off approvals.
          </p>
        </header>

        <section aria-label="Workforce metrics" className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div>
              <p className="text-sm font-medium text-slate-600">Total headcount</p>
              <p className="mt-2 text-3xl font-semibold tracking-tight">{totalEmployees ?? 0}</p>
            </div>
            <span className="grid h-11 w-11 place-items-center rounded-lg bg-blue-50 text-blue-700">
              <Users className="h-5 w-5" />
            </span>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div>
              <p className="text-sm font-medium text-slate-600">Currently on leave</p>
              <p className="mt-2 text-3xl font-semibold tracking-tight">{onLeaveCount ?? 0}</p>
            </div>
            <span className="grid h-11 w-11 place-items-center rounded-lg bg-amber-50 text-amber-700">
              <CalendarClock className="h-5 w-5" />
            </span>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div>
              <p className="text-sm font-medium text-slate-600">Pending time-off requests</p>
              <p className="mt-2 text-3xl font-semibold tracking-tight">{pendingLeaves ?? 0}</p>
            </div>
            <span className="grid h-11 w-11 place-items-center rounded-lg bg-emerald-50 text-emerald-700">
              <CheckCircle2 className="h-5 w-5" />
            </span>
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-3 border-b border-slate-200 px-6 py-4">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-slate-100 text-slate-700">
              <ClipboardList className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-semibold">Recent activity</h2>
              <p className="mt-0.5 text-xs text-slate-500">Latest workforce updates and decisions</p>
            </div>
          </div>

          <ul className="divide-y divide-slate-100">
            {auditLogs && auditLogs.length > 0 ? (
              auditLogs.map((log) => (
                <li
                  key={log.id}
                  className="flex flex-col gap-2 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <span className="font-medium">{log.actor_name === 'Admin' ? 'Administrator' : log.actor_name}</span>
                    <span className="mx-2 inline-flex rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-800">
                      {formatAction(log.action)}
                    </span>
                    <span className="text-sm text-slate-600">
                      {formatActivityDetails(log.details)}
                    </span>
                  </div>
                  <span className="shrink-0 text-xs text-slate-500">
                    {new Date(log.created_at).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </span>
                </li>
              ))
            ) : (
              <li className="px-6 py-8 text-center text-sm text-slate-500">
                No recent activity to display.
              </li>
            )}
          </ul>
        </section>
      </div>
    </main>
  )
}