'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Search, UserPlus, Pencil, X } from 'lucide-react'

type Employee = {
  id: string
  full_name: string
  email: string
  department: string
  role: string
  status: 'active' | 'onboarding' | 'on_leave' | 'inactive'
  hire_date: string
}

const employmentStatusLabels: Record<Employee['status'], string> = {
  active: 'Active',
  onboarding: 'Onboarding',
  on_leave: 'On leave',
  inactive: 'Inactive',
}

const emptyForm = {
  full_name: '',
  email: '',
  department: 'Operations',
  role: 'Coordinator',
  status: 'active' as Employee['status'],
  hire_date: '',
}

export default function EmployeesPage({ demoSessionId }: { demoSessionId: string | null }) {
  const supabase = useMemo(() => createClient(), [])

  const [employees, setEmployees] = useState<Employee[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)

  const loadEmployees = useCallback(async () => {
    try {
      const { data, error: fetchError } = await supabase
        .from('employees')
        .select('id, full_name, email, department, role, status, hire_date')
        .eq('demo_session_id', demoSessionId ?? '')
        .order('full_name', { ascending: true })

      setError(null)
      if (fetchError) {
        setError(fetchError.message)
      } else {
        setEmployees((data as Employee[]) ?? [])
      }
    } catch (fetchError) {
      setError(
        fetchError instanceof Error
          ? fetchError.message
          : 'An unexpected error occurred while loading employees.'
      )
    } finally {
      setLoading(false)
    }
  }, [demoSessionId, supabase])

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadEmployees()
    }, 0)
    return () => window.clearTimeout(timeoutId)
  }, [loadEmployees])

  const departments = useMemo(() => {
    const set = new Set(employees.map((e) => e.department).filter(Boolean))
    return Array.from(set).sort()
  }, [employees])

  const roles = useMemo(() => {
    const set = new Set(employees.map((e) => e.role).filter(Boolean))
    return Array.from(set).sort()
  }, [employees])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return employees.filter((emp) => {
      const matchesSearch =
        !q ||
        emp.full_name?.toLowerCase().includes(q) ||
        emp.email?.toLowerCase().includes(q) ||
        emp.role?.toLowerCase().includes(q)
      const matchesDept = departmentFilter === 'all' || emp.department === departmentFilter
      const matchesStatus = statusFilter === 'all' || emp.status === statusFilter
      return matchesSearch && matchesDept && matchesStatus
    })
  }, [employees, search, departmentFilter, statusFilter])

  function openAddModal() {
    setEditingId(null)
    setForm({
      ...emptyForm,
      department: departments.includes(emptyForm.department)
        ? emptyForm.department
        : departments[0] ?? '',
      role: roles.includes(emptyForm.role) ? emptyForm.role : roles[0] ?? '',
      hire_date: new Date().toISOString().split('T')[0],
    })
    setModalOpen(true)
  }

  function openEditModal(emp: Employee) {
    setEditingId(emp.id)
    setForm({
      full_name: emp.full_name ?? '',
      email: emp.email ?? '',
      department: emp.department ?? 'Operations',
      role: emp.role ?? '',
      status: emp.status ?? 'active',
      hire_date: emp.hire_date ?? new Date().toISOString().split('T')[0],
    })
    setModalOpen(true)
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    if (!demoSessionId) {
      setError('Your demo session has expired. Start a new demo session to continue.')
      setSaving(false)
      return
    }

    let targetId: string

    if (editingId) {
      const { error: updateError } = await supabase
        .from('employees')
        .update(form)
        .eq('id', editingId)
        .eq('demo_session_id', demoSessionId)

      if (updateError) {
        setError(updateError.message)
        setSaving(false)
        return
      }

      targetId = editingId
    } else {
      const { data: insertedEmployee, error: insertError } = await supabase
        .from('employees')
        .insert({ ...form, demo_session_id: demoSessionId })
        .select('id')
        .single()

      if (insertError || !insertedEmployee) {
        setError(insertError?.message ?? 'The employee record was not returned after saving.')
        setSaving(false)
        return
      }

      targetId = insertedEmployee.id
    }

    const { error: auditError } = await supabase.from('audit_logs').insert({
      actor_name: 'Admin',
      action: editingId ? 'UPDATED_EMPLOYEE' : 'ADDED_EMPLOYEE',
      target_table: 'employees',
      target_id: targetId,
      demo_session_id: demoSessionId,
      details: editingId
        ? `Updated ${form.full_name} (${form.status})`
        : `Added ${form.full_name} to ${form.department}`,
    })

    setSaving(false)
    setModalOpen(false)
    await loadEmployees()
    if (auditError) {
      setError(`Employee saved, but its audit entry could not be recorded: ${auditError.message}`)
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-5 py-8 md:px-8 md:py-10">
      <div className="mx-auto max-w-7xl space-y-7">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-700">
              People
            </p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">Employee directory</h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Manage employee records, departments, job titles, and employment status.
            </p>
          </div>
          <button
            onClick={openAddModal}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-blue-800"
          >
            <UserPlus className="h-4 w-4" />
            Add employee
          </button>
        </header>

        <section aria-label="Employee search and filters" className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search employees"
              placeholder="Search by name, email, or job title"
              className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
          >
            <option value="all">All departments</option>
            {departments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
          >
            <option value="all">All employment statuses</option>
            <option value="active">Active</option>
            <option value="onboarding">Onboarding</option>
            <option value="on_leave">On leave</option>
            <option value="inactive">Inactive</option>
          </select>
        </section>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
            {error}
          </div>
        )}

        <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-6 py-3.5 font-semibold">Employee</th>
                <th className="px-6 py-3.5 font-semibold">Department</th>
                <th className="px-6 py-3.5 font-semibold">Job title</th>
                <th className="px-6 py-3.5 font-semibold">Employment status</th>
                <th className="px-6 py-3.5 font-semibold">Start date</th>
                <th className="px-6 py-3.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-500">
                    Loading employee records...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-500">
                    No employee records match these filters.
                  </td>
                </tr>
              ) : (
                filtered.map((emp) => (
                  <tr key={emp.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-4">
                      <Link
                        href={`/employees/${emp.id}`}
                        className="font-medium text-slate-900 hover:text-blue-800 hover:underline"
                        aria-label={`View profile for ${emp.full_name}`}
                      >
                        {emp.full_name}
                      </Link>
                      <div className="text-xs text-slate-500">{emp.email}</div>
                    </td>
                    <td className="px-6 py-4 text-slate-700">{emp.department}</td>
                    <td className="px-6 py-4 text-slate-700">{emp.role}</td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          emp.status === 'active'
                            ? 'bg-emerald-50 text-emerald-700'
                            : emp.status === 'onboarding'
                              ? 'bg-blue-50 text-blue-700'
                              : emp.status === 'on_leave'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {employmentStatusLabels[emp.status]}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-slate-700">
                      {emp.hire_date
                        ? new Date(`${emp.hire_date}T00:00:00`).toLocaleDateString()
                        : '—'}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => openEditModal(emp)}
                        className="inline-flex cursor-pointer items-center gap-1 text-sm font-medium text-blue-700 hover:text-blue-900"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit details
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </section>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-xl border border-slate-200 shadow-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">
                {editingId ? 'Edit employee record' : 'Add employee'}
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Full name
                </label>
                <input
                  required
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Work email
                </label>
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Department
                  </label>
                  <select
                    required
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
                  >
                    <option value="" disabled>
                      {departments.length > 0 ? 'Select a department' : 'No departments available'}
                    </option>
                    {departments.map((department) => (
                      <option key={department} value={department}>
                        {department}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Job title
                  </label>
                  <select
                    required
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
                  >
                    <option value="" disabled>
                      {roles.length > 0 ? 'Select a job title' : 'No job titles available'}
                    </option>
                    {roles.map((role) => (
                      <option key={role} value={role}>
                        {role}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Employment status
                </label>
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm({ ...form, status: e.target.value as Employee['status'] })
                  }
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
                >
                  <option value="active">Active</option>
                  <option value="onboarding">Onboarding</option>
                  <option value="on_leave">On leave</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Start date
                </label>
                <input
                  required
                  type="date"
                  value={form.hire_date}
                  onChange={(e) => setForm({ ...form, hire_date: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-sm text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save employee'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  )
}