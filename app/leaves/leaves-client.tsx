'use client'

import { startTransition, useCallback, useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { CalendarPlus, Check, X } from 'lucide-react'

type EmployeeOption = {
  id: string
  full_name: string
  department: string
}

type LeaveType = 'annual' | 'sick' | 'casual'

type LeaveRequest = {
  id: string
  employee_id: string
  leave_type: LeaveType | null
  start_date: string
  end_date: string
  reason: string | null
  status: 'pending' | 'approved' | 'rejected'
  created_at?: string
}

export default function LeavesPage({ demoSessionId }: { demoSessionId: string | null }) {
  const supabase = useMemo(() => createClient(), [])

  const [employees, setEmployees] = useState<EmployeeOption[]>([])
  const [requests, setRequests] = useState<LeaveRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<'all' | LeaveRequest['status']>('all')

  const [form, setForm] = useState({
    employee_id: '',
    leave_type: 'annual' as LeaveType,
    start_date: '',
    end_date: '',
    reason: '',
  })

  const loadData = useCallback(async () => {
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) {
      setError(userError?.message ?? 'Sign in to view time-off requests.')
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .eq('user_id', user.id)
      .maybeSingle()

    if (profileError || !profile || (profile.role !== 'admin' && profile.role !== 'employee')) {
      setError(profileError?.message ?? 'Your account has no assigned application role. Contact an administrator.')
      setLoading(false)
      return
    }
    setIsAdmin(profile.role === 'admin')

    const [{ data: empData, error: empErr }, { data: reqData, error: reqErr }] =
      await Promise.all([
        supabase
          .from('employees')
          .select('id, full_name, department')
          .eq('demo_session_id', demoSessionId ?? '')
          .order('full_name', { ascending: true }),
        supabase
          .from('leave_requests')
          .select('id, employee_id, leave_type, start_date, end_date, reason, status, created_at')
          .eq('demo_session_id', demoSessionId ?? '')
          .order('created_at', { ascending: false }),
      ])

    if (empErr || reqErr) {
      setError(empErr?.message || reqErr?.message || 'Unable to load employee and time-off data.')
    } else {
      const empList = (empData as EmployeeOption[]) ?? []
      setEmployees(empList)
      setRequests((reqData as LeaveRequest[]) ?? [])
      setForm((prev) =>
        prev.employee_id || empList.length === 0
          ? prev
          : { ...prev, employee_id: empList[0].id }
      )
    }

    setLoading(false)
  }, [demoSessionId, supabase])

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadData()
    }, 0)
    return () => window.clearTimeout(timeoutId)
  }, [loadData])

  useEffect(() => {
    const today = new Date().toISOString().split('T')[0]
    startTransition(() => {
      setForm((prev) => ({
        ...prev,
        start_date: prev.start_date || today,
        end_date: prev.end_date || today,
      }))
    })
  }, [])

  const employeeMap = useMemo(() => {
    const map = new Map<string, EmployeeOption>()
    for (const emp of employees) map.set(emp.id, emp)
    return map
  }, [employees])

  const visibleRequests = useMemo(() => {
    if (statusFilter === 'all') return requests
    return requests.filter((r) => r.status === statusFilter)
  }, [requests, statusFilter])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.employee_id) {
      setError('Select an employee before submitting a time-off request.')
      return
    }
    if (form.end_date < form.start_date) {
      setError('The end date must be on or after the start date.')
      return
    }

    setError(null)
    setConfirmOpen(true)
  }

  async function submitConfirmedRequest() {
    if (form.end_date < form.start_date) {
      setError('The end date must be on or after the start date.')
      return
    }
    if (!demoSessionId) {
      setError('Your demo session has expired. Start a new demo session to continue.')
      return
    }

    setSubmitting(true)
    setError(null)

    const { data: createdRequest, error: insertError } = await supabase
      .from('leave_requests')
      .insert({
        employee_id: form.employee_id,
        leave_type: form.leave_type,
        start_date: form.start_date,
        end_date: form.end_date,
        reason: form.reason.trim() || null,
        status: 'pending',
        demo_session_id: demoSessionId,
      })
      .select('id')
      .single()

    if (insertError || !createdRequest) {
      setError(insertError?.message ?? 'The time-off request was not returned after saving.')
      setSubmitting(false)
      return
    }

    const empName = employeeMap.get(form.employee_id)?.full_name ?? 'Employee'
    const { error: auditError } = await supabase.from('audit_logs').insert({
      actor_name: empName,
      action: 'REQUESTED_LEAVE',
      target_table: 'leave_requests',
      target_id: createdRequest.id,
      demo_session_id: demoSessionId,
      details: `${form.leave_type} leave from ${form.start_date} to ${form.end_date}`,
    })

    setForm((prev) => ({ ...prev, reason: '' }))
    setConfirmOpen(false)
    setSubmitting(false)
    await loadData()
    if (auditError) {
      setError(`Request submitted, but its audit entry could not be recorded: ${auditError.message}`)
    }
  }

  async function handleDecision(req: LeaveRequest, nextStatus: 'approved' | 'rejected') {
    if (!isAdmin) {
      setError('Only administrators can make approval decisions.')
      return
    }
    if (!demoSessionId) {
      setError('Your demo session has expired. Start a new demo session to continue.')
      return
    }

    setError(null)

    const { error: updateError } = await supabase
      .from('leave_requests')
      .update({ status: nextStatus })
      .eq('id', req.id)
      .eq('demo_session_id', demoSessionId)

    if (updateError) {
      setError(updateError.message)
      return
    }

    let followUpError: string | null = null
    if (nextStatus === 'approved') {
      const { error: employeeUpdateError } = await supabase
        .from('employees')
        .update({ status: 'on_leave' })
        .eq('id', req.employee_id)
        .eq('demo_session_id', demoSessionId)

      if (employeeUpdateError) {
        followUpError = `Employee status could not be updated: ${employeeUpdateError.message}`
      }
    }

    const empName = employeeMap.get(req.employee_id)?.full_name ?? 'Employee'
    const { error: auditError } = await supabase.from('audit_logs').insert({
      actor_name: 'Admin',
      action: nextStatus === 'approved' ? 'APPROVED_LEAVE' : 'REJECTED_LEAVE',
      target_table: 'leave_requests',
      target_id: req.id,
      demo_session_id: demoSessionId,
      details: `${nextStatus} ${req.leave_type ?? 'unspecified'} leave for ${empName}`,
    })

    await loadData()
    if (followUpError || auditError) {
      setError(
        [
          followUpError,
          auditError ? `Audit entry could not be recorded: ${auditError.message}` : null,
        ]
          .filter(Boolean)
          .join(' ')
      )
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-5 py-8 md:px-8 md:py-10">
      <div className="mx-auto max-w-7xl space-y-7">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-700">
              Time and attendance
            </p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">Time-off requests</h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Submit employee time-off requests and manage approval decisions.
            </p>
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | LeaveRequest['status'])}
            className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white w-fit"
          >
            <option value="all">All request statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </header>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
            {error}
          </div>
        )}

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-1 flex items-center gap-2 text-lg font-semibold">
            <CalendarPlus className="h-5 w-5 text-blue-700" />
            Request time off
          </h2>
          <p className="mb-5 text-sm text-slate-500">
            Choose a time-off category and dates. Your request will be sent for review.
          </p>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 md:grid-cols-5">
            <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 md:col-span-2">
              Employee
              <select
                required
                value={form.employee_id}
                onChange={(e) => setForm({ ...form, employee_id: e.target.value })}
                className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
              >
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.full_name} ({emp.department})
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
              Time-off category
              <select
                value={form.leave_type}
                onChange={(e) =>
                  setForm({ ...form, leave_type: e.target.value as LeaveType })
                }
                className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
              >
                <option value="annual">Annual leave</option>
                <option value="sick">Sick leave</option>
                <option value="casual">Casual leave</option>
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
              Start date
              <input
                required
                type="date"
                value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                className="px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
              End date
              <input
                required
                type="date"
                value={form.end_date}
                min={form.start_date}
                onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                className="px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 md:col-span-4">
              Notes for approver (optional)
              <input
                type="text"
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                placeholder="Add relevant context"
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal"
              />
            </label>

            <button
              type="submit"
              disabled={submitting || employees.length === 0}
              className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit request'}
            </button>
          </form>
        </section>

        <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 px-6 py-4">
            <h2 className="font-semibold">Requests and approvals</h2>
            <p className="mt-1 text-sm text-slate-500">
              Review request dates, categories, and current decisions.
            </p>
          </div>
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-6 py-3 font-semibold">Employee</th>
                <th className="px-6 py-3.5 font-semibold">Category</th>
                <th className="px-6 py-3.5 font-semibold">Requested dates</th>
                <th className="px-6 py-3.5 font-semibold">Status</th>
                <th className="px-6 py-3.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-500">
                    Loading time-off requests...
                  </td>
                </tr>
              ) : visibleRequests.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-500">
                    No time-off requests match this filter.
                  </td>
                </tr>
              ) : (
                visibleRequests.map((req) => {
                  const emp = employeeMap.get(req.employee_id)
                  return (
                    <tr key={req.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-4">
                        <div className="font-medium text-slate-900">
                          {emp?.full_name ?? 'Unknown Employee'}
                        </div>
                        {req.reason && (
                          <div className="text-xs text-slate-500">{req.reason}</div>
                        )}
                      </td>
                      <td className="px-6 py-4 capitalize text-slate-700">
                        {req.leave_type ?? 'Unspecified'}
                      </td>
                      <td className="px-6 py-4 text-slate-700 whitespace-nowrap">
                        {req.start_date} → {req.end_date}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${
                            req.status === 'approved'
                              ? 'bg-emerald-50 text-emerald-700'
                              : req.status === 'pending'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {req.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right whitespace-nowrap">
                        {req.status === 'pending' && isAdmin ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              onClick={() => handleDecision(req, 'approved')}
                              className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-800"
                            >
                              <Check className="h-3.5 w-3.5" />
                              Approve
                            </button>
                            <button
                              onClick={() => handleDecision(req, 'rejected')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-rose-50 text-rose-700 text-xs font-medium hover:bg-rose-100"
                            >
                              <X className="h-3.5 w-3.5" />
                              Decline
                            </button>
                          </div>
                        ) : req.status === 'pending' ? (
                          <span className="text-xs text-slate-500">Pending review</span>
                        ) : (
                          <span className="text-xs text-slate-500">Decision recorded</span>
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </section>
      </div>

      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-leave-title"
            className="w-full max-w-md space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-lg"
          >
            <div>
              <h2 id="confirm-leave-title" className="text-lg font-semibold">
                Confirm time-off request
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Submit this time-off request for {employeeMap.get(form.employee_id)?.full_name ?? 'the selected employee'}?
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 rounded-lg bg-slate-50 p-4 text-sm sm:grid-cols-3">
              <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
                Time-off category
                <select
                  value={form.leave_type}
                  onChange={(e) =>
                    setForm({ ...form, leave_type: e.target.value as LeaveType })
                  }
                  className="px-3 py-2 border border-slate-200 rounded-lg bg-white text-sm"
                >
                  <option value="annual">Annual leave</option>
                  <option value="sick">Sick leave</option>
                  <option value="casual">Casual leave</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
                Start date
                <input
                  required
                  type="date"
                  value={form.start_date}
                  onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                  className="px-3 py-2 border border-slate-200 rounded-lg bg-white text-sm"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
                End date
                <input
                  required
                  type="date"
                  min={form.start_date}
                  value={form.end_date}
                  onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                  className="px-3 py-2 border border-slate-200 rounded-lg bg-white text-sm"
                />
              </label>
              {form.reason.trim() && (
                <div className="text-xs sm:col-span-3">
                  <span className="font-medium text-slate-600">Notes: </span>
                  <span className="text-slate-800">{form.reason.trim()}</span>
                </div>
              )}
            </div>
            {error && (
              <p role="alert" className="text-sm text-red-700">{error}</p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmOpen(false)}
                className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={submitConfirmedRequest}
                className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Confirm request'}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  )
}