import { NextResponse } from 'next/server'
import { getDemoContext, getSessionEmployee } from '@/lib/supabase/demo'

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await getDemoContext()
  if (!context.ok) {
    return NextResponse.json({ error: context.error }, { status: context.status })
  }

  const { id } = await params
  let employeeId = id
  if (context.role === 'employee') {
    const { data: ownEmployee, error } = await getSessionEmployee(context)
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }
    if (!ownEmployee || (id !== context.employeeId && id !== ownEmployee.id)) {
      return NextResponse.json({ error: 'Employee profile not found.' }, { status: 404 })
    }
    employeeId = ownEmployee.id
  }

  const { data: employee, error: employeeError } = await context.supabaseAdmin
    .from('employees')
    .select('id, full_name, email, department, role, status, hire_date')
    .eq('id', employeeId)
    .eq('demo_session_id', context.sessionId)
    .maybeSingle()

  if (employeeError) {
    return NextResponse.json({ error: employeeError.message }, { status: 500 })
  }
  if (!employee) {
    return NextResponse.json({ error: 'Employee profile not found.' }, { status: 404 })
  }

  const { data: leaveRequests, error: leaveError } = await context.supabaseAdmin
    .from('leave_requests')
    .select('id, leave_type, start_date, end_date, reason, status, created_at')
    .eq('employee_id', employee.id)
    .eq('demo_session_id', context.sessionId)
    .order('created_at', { ascending: false })

  if (leaveError) {
    return NextResponse.json({ error: leaveError.message }, { status: 500 })
  }

  let auditLogs: Array<{
    id: string
    action: string
    actor_name: string
    details: string
    created_at: string
  }> = []
  if (leaveRequests.length) {
    const { data, error: auditError } = await context.supabaseAdmin
      .from('audit_logs')
      .select('id, action, actor_name, details, created_at')
      .eq('demo_session_id', context.sessionId)
      .eq('target_table', 'leave_requests')
      .in('target_id', leaveRequests.map((request) => request.id))
      .order('created_at', { ascending: false })

    if (auditError) {
      return NextResponse.json({ error: auditError.message }, { status: 500 })
    }
    auditLogs = data ?? []
  }

  return NextResponse.json({ employee, leaveRequests, auditLogs })
}
