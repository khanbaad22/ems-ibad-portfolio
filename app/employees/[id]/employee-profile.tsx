'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, BadgeDollarSign, CalendarDays, ClipboardCheck, Star } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

type Employee = {
  id: string
  full_name: string
  email: string
  department: string
  role: string
  status: string
  hire_date: string
}

type LeaveRequest = {
  id: string
  leave_type: string | null
  start_date: string
  end_date: string
  reason: string | null
  status: string
  created_at: string
}

type PerformanceReview = {
  id: string
  review_date: string
  rating: number | string
  summary: string
}

type CompensationRecord = {
  id: string
  effective_date: string
  annual_salary: number | string
  currency: string
  notes: string | null
}

type AuditLog = {
  id: string
  action: string
  actor_name: string
  details: string
  created_at: string
}

type Activity = {
  id: string
  date: string
  category: string
  title: string
  details: string
}

function formatDate(value: string) {
  const date = value.slice(0, 10)
  return new Date(`${date}T00:00:00`).toLocaleDateString()
}

function formatSalary(amount: number | string, currency: string) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(Number(amount))
}

function formatLeaveType(type: string | null) {
  const labels: Record<string, string> = {
    annual: 'Annual leave',
    sick: 'Sick leave',
    casual: 'Casual leave',
  }
  return type ? labels[type] ?? 'Time off' : 'Time off'
}

function formatAuditAction(action: string) {
  const labels: Record<string, string> = {
    REQUESTED_LEAVE: 'Time-off request submitted',
    APPROVED_LEAVE: 'Time-off request approved',
    REJECTED_LEAVE: 'Time-off request declined',
  }
  return labels[action] ?? action.replaceAll('_', ' ').toLowerCase()
}

export default function EmployeeProfile({
  employeeId,
  isAdmin,
  demoSessionId,
}: {
  employeeId: string
  isAdmin: boolean
  demoSessionId: string
}) {
  const supabase = useMemo(() => createClient(), [])
  const [employee, setEmployee] = useState<Employee | null>(null)
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([])
  const [reviews, setReviews] = useState<PerformanceReview[]>([])
  const [compensation, setCompensation] = useState<CompensationRecord[]>([])
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([])
  const [loading, setLoading] = useState(true)
  const [savingReview, setSavingReview] = useState(false)
  const [savingCompensation, setSavingCompensation] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reviewFormOpen, setReviewFormOpen] = useState(false)
  const [compensationFormOpen, setCompensationFormOpen] = useState(false)
  const [reviewDraft, setReviewDraft] = useState({ review_date: '', rating: '', summary: '' })
  const [compensationDraft, setCompensationDraft] = useState({
    effective_date: '',
    annual_salary: '',
    notes: '',
  })

  const loadProfile = useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      const [
        { data: employeeData, error: employeeError },
        { data: leaveData, error: leaveError },
        { data: reviewData, error: reviewError },
        { data: compensationData, error: compensationError },
      ] = await Promise.all([
        supabase
          .from('employees')
          .select('id, full_name, email, department, role, status, hire_date')
          .eq('id', employeeId)
          .eq('demo_session_id', demoSessionId)
          .maybeSingle(),
        supabase
          .from('leave_requests')
          .select('id, leave_type, start_date, end_date, reason, status, created_at')
          .eq('employee_id', employeeId)
          .eq('demo_session_id', demoSessionId)
          .order('created_at', { ascending: false }),
        supabase
          .from('performance_reviews')
          .select('id, review_date, rating, summary')
          .eq('employee_id', employeeId)
          .order('review_date', { ascending: false }),
        supabase
          .from('compensation_history')
          .select('id, effective_date, annual_salary, currency, notes')
          .eq('employee_id', employeeId)
          .order('effective_date', { ascending: false }),
      ])

      if (employeeError) throw new Error(`Could not load employee: ${employeeError.message}`)
      if (!employeeData) throw new Error('Employee profile not found.')
      if (leaveError) throw new Error(`Could not load time-off requests: ${leaveError.message}`)
      if (reviewError) throw new Error(`Could not load performance reviews: ${reviewError.message}`)
      if (compensationError) {
        throw new Error(`Could not load compensation history: ${compensationError.message}`)
      }

      let auditLogData: AuditLog[] = []
      if (leaveData?.length) {
        const { data, error: auditError } = await supabase
          .from('audit_logs')
          .select('id, action, actor_name, details, created_at')
          .eq('demo_session_id', demoSessionId)
          .eq('target_table', 'leave_requests')
          .in('target_id', leaveData.map((request) => request.id))
          .order('created_at', { ascending: false })

        if (auditError) throw new Error(`Could not load activity log: ${auditError.message}`)
        auditLogData = data ?? []
      }

      setEmployee(employeeData)
      setLeaveRequests(leaveData ?? [])
      setReviews(reviewData ?? [])
      setCompensation(compensationData ?? [])
      setAuditLogs(auditLogData)
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : 'An unexpected error occurred while loading this employee.'
      )
    } finally {
      setLoading(false)
    }
  }, [demoSessionId, employeeId, supabase])

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadProfile()
    }, 0)
    return () => window.clearTimeout(timeoutId)
  }, [loadProfile])

  const activity = useMemo(() => {
    if (!employee) return []

    const items: Activity[] = [
      {
        id: `onboarding-${employee.id}`,
        date: employee.hire_date,
        category: 'Onboarding',
        title: 'Employment started',
        details: `Started as ${employee.role} in ${employee.department}.`,
      },
      ...reviews.map((review) => ({
        id: `review-${review.id}`,
        date: review.review_date,
        category: 'Performance',
        title: `Performance review · ${Number(review.rating).toFixed(1)} / 5`,
        details: review.summary,
      })),
      ...compensation.map((record) => ({
        id: `compensation-${record.id}`,
        date: record.effective_date,
        category: 'Compensation',
        title: `Annual compensation · ${formatSalary(record.annual_salary, record.currency)}`,
        details: record.notes || `Sample annual compensation in ${record.currency}.`,
      })),
      ...leaveRequests.map((request) => ({
        id: `leave-${request.id}`,
        date: request.created_at || request.start_date,
        category: 'Leave',
        title: `${formatLeaveType(request.leave_type)} request · ${
          request.status.charAt(0).toUpperCase() + request.status.slice(1)
        }`,
        details: `${formatDate(request.start_date)} – ${formatDate(request.end_date)}${
          request.reason ? ` · ${request.reason}` : ''
        }`,
      })),
      ...auditLogs.map((log) => ({
        id: `audit-${log.id}`,
        date: log.created_at,
        category: 'Activity log',
        title: formatAuditAction(log.action),
        details: `${log.details} · Recorded by ${log.actor_name}.`,
      })),
    ]

    return items.sort((first, second) => second.date.localeCompare(first.date))
  }, [auditLogs, compensation, employee, leaveRequests, reviews])

  async function handleAddReview(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!employee) return

    const rating = Number(reviewDraft.rating)
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      setError('Performance rating must be between 1 and 5.')
      return
    }

    setSavingReview(true)
    setError(null)
    try {
      const { data, error: insertError } = await supabase
        .from('performance_reviews')
        .insert({
          employee_id: employee.id,
          review_date: reviewDraft.review_date,
          rating,
          summary: reviewDraft.summary.trim(),
        })
        .select('id, review_date, rating, summary')
        .single()

      if (insertError || !data) {
        throw new Error(insertError?.message ?? 'The performance review was not returned after saving.')
      }

      setReviews((current) =>
        [data, ...current].sort((first, second) =>
          second.review_date.localeCompare(first.review_date)
        )
      )
      setReviewDraft({ review_date: '', rating: '', summary: '' })
      setReviewFormOpen(false)
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : 'An unexpected error occurred while saving the performance review.'
      )
    } finally {
      setSavingReview(false)
    }
  }

  async function handleAddCompensation(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!employee) return

    const annualSalary = Number(compensationDraft.annual_salary)
    if (!Number.isFinite(annualSalary) || annualSalary < 0) {
      setError('Annual compensation must be a non-negative amount.')
      return
    }

    setSavingCompensation(true)
    setError(null)
    try {
      const { data, error: insertError } = await supabase
        .from('compensation_history')
        .insert({
          employee_id: employee.id,
          effective_date: compensationDraft.effective_date,
          annual_salary: annualSalary,
          currency: 'USD',
          notes: compensationDraft.notes.trim() || null,
        })
        .select('id, effective_date, annual_salary, currency, notes')
        .single()

      if (insertError || !data) {
        throw new Error(insertError?.message ?? 'The compensation record was not returned after saving.')
      }

      setCompensation((current) =>
        [data, ...current].sort((first, second) =>
          second.effective_date.localeCompare(first.effective_date)
        )
      )
      setCompensationDraft({ effective_date: '', annual_salary: '', notes: '' })
      setCompensationFormOpen(false)
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : 'An unexpected error occurred while saving the compensation record.'
      )
    } finally {
      setSavingCompensation(false)
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-5 py-8 text-slate-900 sm:px-8 md:py-10">
      <div className="mx-auto max-w-7xl space-y-6">
        <Link
          href={isAdmin ? '/employees' : '/leaves'}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          {isAdmin ? 'Employee directory' : 'My time off'}
        </Link>

        {loading && <p className="py-8 text-sm text-slate-500">Loading employee profile...</p>}

        {error && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        )}

        {!loading && employee && (
          <>
            <header className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-700">
                    {isAdmin ? 'Employee profile' : 'My profile'}
                  </p>
                  <h1 className="mt-1 text-3xl font-semibold tracking-tight">{employee.full_name}</h1>
                  <p className="mt-1 text-sm text-slate-500">{employee.email}</p>
                </div>
                <span className="w-fit rounded-full bg-slate-100 px-3 py-1 text-xs font-medium capitalize text-slate-700">
                  {employee.status.replaceAll('_', ' ')}
                </span>
              </div>

              <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-3">
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Department</dt>
                  <dd className="mt-1 text-sm font-medium">{employee.department}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Job title</dt>
                  <dd className="mt-1 text-sm font-medium">{employee.role}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Start date</dt>
                  <dd className="mt-1 text-sm font-medium">{formatDate(employee.hire_date)}</dd>
                </div>
              </dl>
            </header>

            <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <BadgeDollarSign className="h-5 w-5 text-slate-500" />
                <p className="mt-3 text-xs font-medium uppercase tracking-wide text-slate-500">
                  Annual compensation (demo)
                </p>
                <p className="mt-1 text-xl font-semibold">
                  {compensation[0]
                    ? formatSalary(compensation[0].annual_salary, compensation[0].currency)
                    : 'No record available'}
                </p>
              </article>
              <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <Star className="h-5 w-5 text-slate-500" />
                <p className="mt-3 text-xs font-medium uppercase tracking-wide text-slate-500">
                  Latest performance review
                </p>
                <p className="mt-1 text-xl font-semibold">
                  {reviews[0] ? `${Number(reviews[0].rating).toFixed(1)} / 5` : 'No review recorded'}
                </p>
              </article>
              <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <CalendarDays className="h-5 w-5 text-slate-500" />
                <p className="mt-3 text-xs font-medium uppercase tracking-wide text-slate-500">
                  Time-off requests
                </p>
                <p className="mt-1 text-xl font-semibold">{leaveRequests.length}</p>
              </article>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="h-5 w-5 text-slate-500" />
                <h2 className="text-lg font-semibold">Employment activity</h2>
              </div>
              <p className="mt-1 text-sm text-slate-500">
                A timeline of employment milestones, review outcomes, compensation changes, and time-off activity.
              </p>

              {activity.length === 0 ? (
                <p className="mt-6 text-sm text-slate-500">No activity has been recorded yet.</p>
              ) : (
                <ol className="mt-6 space-y-5">
                  {activity.map((item) => (
                    <li key={item.id} className="flex gap-4 border-l-2 border-slate-200 pl-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h3 className="font-medium">{item.title}</h3>
                          <time className="text-xs text-slate-500">{formatDate(item.date)}</time>
                        </div>
                        <p className="mt-1 text-xs font-medium text-slate-500">{item.category}</p>
                        <p className="mt-1 text-sm text-slate-600">{item.details}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-lg font-semibold">Performance reviews</h2>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setReviewFormOpen((open) => !open)}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50"
                    >
                      {reviewFormOpen ? 'Cancel' : 'Add performance review'}
                    </button>
                  )}
                </div>

                {isAdmin && reviewFormOpen && (
                  <form onSubmit={handleAddReview} className="mt-4 space-y-3 rounded-lg bg-slate-50 p-4">
                    <label className="block space-y-1 text-sm font-medium">
                      Review date
                      <input
                        required
                        type="date"
                        value={reviewDraft.review_date}
                        onChange={(event) =>
                          setReviewDraft({ ...reviewDraft, review_date: event.target.value })
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-normal"
                      />
                    </label>
                    <label className="block space-y-1 text-sm font-medium">
                      Rating (1–5)
                      <input
                        required
                        type="number"
                        min="1"
                        max="5"
                        step="0.1"
                        value={reviewDraft.rating}
                        onChange={(event) =>
                          setReviewDraft({ ...reviewDraft, rating: event.target.value })
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-normal"
                      />
                    </label>
                    <label className="block space-y-1 text-sm font-medium">
                      Summary
                      <textarea
                        required
                        minLength={3}
                        value={reviewDraft.summary}
                        onChange={(event) =>
                          setReviewDraft({ ...reviewDraft, summary: event.target.value })
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-normal"
                        rows={3}
                      />
                    </label>
                    <button
                      type="submit"
                      disabled={savingReview}
                      className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-50"
                    >
                      {savingReview ? 'Saving...' : 'Save performance review'}
                    </button>
                  </form>
                )}

                <ul className="mt-4 divide-y divide-slate-100">
                  {reviews.length === 0 ? (
                    <li className="py-4 text-sm text-slate-500">No reviews recorded.</li>
                  ) : (
                    reviews.map((review) => (
                      <li key={review.id} className="py-4">
                        <div className="flex justify-between gap-3">
                          <span className="font-medium">{Number(review.rating).toFixed(1)} / 5</span>
                          <time className="text-sm text-slate-500">{formatDate(review.review_date)}</time>
                        </div>
                        <p className="mt-1 text-sm text-slate-600">{review.summary}</p>
                      </li>
                    ))
                  )}
                </ul>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-lg font-semibold">Compensation history</h2>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setCompensationFormOpen((open) => !open)}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50"
                    >
                      {compensationFormOpen ? 'Cancel' : 'Add compensation record'}
                    </button>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Illustrative annual amounts shown in USD.
                </p>

                {isAdmin && compensationFormOpen && (
                  <form
                    onSubmit={handleAddCompensation}
                    className="mt-4 space-y-3 rounded-lg bg-slate-50 p-4"
                  >
                    <label className="block space-y-1 text-sm font-medium">
                      Effective date
                      <input
                        required
                        type="date"
                        value={compensationDraft.effective_date}
                        onChange={(event) =>
                          setCompensationDraft({
                            ...compensationDraft,
                            effective_date: event.target.value,
                          })
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-normal"
                      />
                    </label>
                    <label className="block space-y-1 text-sm font-medium">
                      Annual compensation (USD)
                      <input
                        required
                        type="number"
                        min="0"
                        step="0.01"
                        value={compensationDraft.annual_salary}
                        onChange={(event) =>
                          setCompensationDraft({
                            ...compensationDraft,
                            annual_salary: event.target.value,
                          })
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-normal"
                      />
                    </label>
                    <label className="block space-y-1 text-sm font-medium">
                      Notes (optional)
                      <input
                        value={compensationDraft.notes}
                        onChange={(event) =>
                          setCompensationDraft({ ...compensationDraft, notes: event.target.value })
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-normal"
                      />
                    </label>
                    <button
                      type="submit"
                      disabled={savingCompensation}
                      className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-50"
                    >
                      {savingCompensation ? 'Saving...' : 'Save compensation'}
                    </button>
                  </form>
                )}

                <ul className="mt-4 divide-y divide-slate-100">
                  {compensation.length === 0 ? (
                    <li className="py-4 text-sm text-slate-500">No compensation history recorded.</li>
                  ) : (
                    compensation.map((record) => (
                      <li key={record.id} className="py-4">
                        <div className="flex justify-between gap-3">
                          <span className="font-medium">
                            {formatSalary(record.annual_salary, record.currency)}
                          </span>
                          <time className="text-sm text-slate-500">
                            {formatDate(record.effective_date)}
                          </time>
                        </div>
                        <p className="mt-1 text-sm text-slate-600">
                          {record.notes || 'Sample annual compensation record.'}
                        </p>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  )
}
