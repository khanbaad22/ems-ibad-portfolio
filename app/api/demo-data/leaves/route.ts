import { NextResponse } from 'next/server'
import { getDemoContext, getSessionEmployee } from '@/lib/supabase/demo'

export async function GET() {
  const context = await getDemoContext()
  if (!context.ok) {
    return NextResponse.json({ error: context.error }, { status: context.status })
  }

  let employeeQuery = context.supabaseAdmin
    .from('employees')
    .select('id, full_name, department')
    .eq('demo_session_id', context.sessionId)
    .order('full_name', { ascending: true })

  let requestQuery = context.supabaseAdmin
    .from('leave_requests')
    .select('id, employee_id, leave_type, start_date, end_date, reason, status, created_at')
    .eq('demo_session_id', context.sessionId)
    .order('created_at', { ascending: false })

  if (context.role === 'employee') {
    const { data: employee, error } = await getSessionEmployee(context)
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }
    if (!employee) {
      return NextResponse.json({ error: 'No employee record is linked to this demo account.' }, { status: 404 })
    }

    employeeQuery = employeeQuery.eq('id', employee.id)
    requestQuery = requestQuery.eq('employee_id', employee.id)
  }

  const [
    { data: employees, error: employeeError },
    { data: requests, error: requestError },
  ] = await Promise.all([employeeQuery, requestQuery])

  if (employeeError || requestError) {
    return NextResponse.json(
      { error: employeeError?.message ?? requestError?.message },
      { status: 500 }
    )
  }

  return NextResponse.json({ role: context.role, employees, requests })
}

export async function POST(request: Request) {
  const context = await getDemoContext()
  if (!context.ok) {
    return NextResponse.json({ error: context.error }, { status: context.status })
  }

  let body: {
    employee_id?: string
    leave_type?: 'annual' | 'sick' | 'casual'
    start_date?: string
    end_date?: string
    reason?: string | null
  }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
  }

  if (!body.start_date || !body.end_date || body.end_date < body.start_date) {
    return NextResponse.json({ error: 'The end date must be on or after the start date.' }, { status: 400 })
  }

  let employeeId = body.employee_id
  let actorName = 'Admin'
  if (context.role === 'employee') {
    const { data: employee, error } = await getSessionEmployee(context)
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }
    if (!employee) {
      return NextResponse.json({ error: 'No employee record is linked to this demo account.' }, { status: 404 })
    }
    employeeId = employee.id
    actorName = employee.full_name
  }

  if (!employeeId) {
    return NextResponse.json({ error: 'Select an employee before submitting a request.' }, { status: 400 })
  }

  const { data: employee, error: employeeError } = await context.supabaseAdmin
    .from('employees')
    .select('id, full_name')
    .eq('id', employeeId)
    .eq('demo_session_id', context.sessionId)
    .maybeSingle()

  if (employeeError) {
    return NextResponse.json({ error: employeeError.message }, { status: 500 })
  }
  if (!employee) {
    return NextResponse.json({ error: 'Employee not found in this demo session.' }, { status: 404 })
  }

  const { data: createdRequest, error: insertError } = await context.supabaseAdmin
    .from('leave_requests')
    .insert({
      employee_id: employee.id,
      leave_type: body.leave_type ?? 'annual',
      start_date: body.start_date,
      end_date: body.end_date,
      reason: body.reason?.trim() || null,
      status: 'pending',
      demo_session_id: context.sessionId,
    })
    .select('id')
    .single()

  if (insertError) {
    return NextResponse.json({ error: insertError.message }, { status: 500 })
  }

  const { error: auditError } = await context.supabaseAdmin.from('audit_logs').insert({
    actor_name: context.role === 'employee' ? actorName : employee.full_name,
    action: 'REQUESTED_LEAVE',
    target_table: 'leave_requests',
    target_id: createdRequest.id,
    details: `${body.leave_type ?? 'annual'} leave from ${body.start_date} to ${body.end_date}`,
    demo_session_id: context.sessionId,
  })

  return NextResponse.json({ data: createdRequest, auditError: auditError?.message ?? null })
}

export async function PATCH(request: Request) {
  const context = await getDemoContext()
  if (!context.ok) {
    return NextResponse.json({ error: context.error }, { status: context.status })
  }
  if (context.role !== 'admin') {
    return NextResponse.json({ error: 'Only administrators can make approval decisions.' }, { status: 403 })
  }

  let body: { id?: string; status?: 'approved' | 'rejected' }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
  }
  if (!body.id || (body.status !== 'approved' && body.status !== 'rejected')) {
    return NextResponse.json({ error: 'A request id and valid decision are required.' }, { status: 400 })
  }

  const { data: updatedRequest, error: updateError } = await context.supabaseAdmin
    .from('leave_requests')
    .update({ status: body.status })
    .eq('id', body.id)
    .eq('demo_session_id', context.sessionId)
    .select('id, employee_id, leave_type')
    .maybeSingle()

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 })
  }
  if (!updatedRequest) {
    return NextResponse.json({ error: 'Time-off request not found in this demo session.' }, { status: 404 })
  }

  let followUpError: string | null = null
  if (body.status === 'approved') {
    const { error } = await context.supabaseAdmin
      .from('employees')
      .update({ status: 'on_leave' })
      .eq('id', updatedRequest.employee_id)
      .eq('demo_session_id', context.sessionId)

    if (error) {
      followUpError = `Employee status could not be updated: ${error.message}`
    }
  }

  const { data: employee } = await context.supabaseAdmin
    .from('employees')
    .select('full_name')
    .eq('id', updatedRequest.employee_id)
    .eq('demo_session_id', context.sessionId)
    .maybeSingle()

  const { error: auditError } = await context.supabaseAdmin.from('audit_logs').insert({
    actor_name: 'Admin',
    action: body.status === 'approved' ? 'APPROVED_LEAVE' : 'REJECTED_LEAVE',
    target_table: 'leave_requests',
    target_id: updatedRequest.id,
    details: `${body.status} ${updatedRequest.leave_type ?? 'unspecified'} leave for ${employee?.full_name ?? 'Employee'}`,
    demo_session_id: context.sessionId,
  })

  return NextResponse.json({
    data: updatedRequest,
    followUpError,
    auditError: auditError?.message ?? null,
  })
}
