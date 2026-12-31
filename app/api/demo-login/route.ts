import { createClient } from '@supabase/supabase-js'
import { randomUUID } from 'crypto'
import { NextResponse } from 'next/server'

export async function POST(req: Request) {
  let body: { role?: string }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
  }

  const { role } = body
  if (role !== 'admin' && role !== 'employee') {
    return NextResponse.json({ error: 'Invalid role.' }, { status: 400 })
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json(
      { error: 'Demo sign-in is not configured on the server.' },
      { status: 500 }
    )
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey)
  const sessionId = `demo_${randomUUID()}`

  const { data: seedEmployees, error: employeeReadError } = await supabaseAdmin
    .from('employees')
    .select('id, full_name, email, department, role, status, hire_date')
    .is('demo_session_id', null)

  if (employeeReadError) {
    return NextResponse.json({ error: employeeReadError.message }, { status: 500 })
  }

  const { data: demoEmployees, error: employeeInsertError } = seedEmployees?.length
    ? await supabaseAdmin
        .from('employees')
        .insert(
          seedEmployees.map((employee) => ({
            full_name: employee.full_name,
            email: employee.email,
            department: employee.department,
            role: employee.role,
            status: employee.status,
            hire_date: employee.hire_date,
            demo_session_id: sessionId,
          }))
        )
        .select('id, email')
    : { data: [], error: null }

  if (employeeInsertError) {
    return NextResponse.json({ error: employeeInsertError.message }, { status: 500 })
  }

  const demoEmployeeIdByEmail = new Map(
    (demoEmployees ?? []).map((employee) => [employee.email, employee.id])
  )
  const seedEmployeeEmailById = new Map(
    (seedEmployees ?? []).map((employee) => [employee.id, employee.email])
  )

  const { data: seedLeaves, error: leaveReadError } = await supabaseAdmin
    .from('leave_requests')
    .select('employee_id, leave_type, start_date, end_date, status, reason')
    .is('demo_session_id', null)

  if (leaveReadError) {
    return NextResponse.json({ error: leaveReadError.message }, { status: 500 })
  }

  const demoLeaves = (seedLeaves ?? []).flatMap((leave) => {
    const seedEmail = seedEmployeeEmailById.get(leave.employee_id)
    const demoEmployeeId = seedEmail ? demoEmployeeIdByEmail.get(seedEmail) : undefined
    return demoEmployeeId
      ? [{
          employee_id: demoEmployeeId,
          leave_type: leave.leave_type,
          start_date: leave.start_date,
          end_date: leave.end_date,
          status: leave.status,
          reason: leave.reason,
          demo_session_id: sessionId,
        }]
      : []
  })

  if (demoLeaves.length) {
    const { error: leaveInsertError } = await supabaseAdmin
      .from('leave_requests')
      .insert(demoLeaves)

    if (leaveInsertError) {
      return NextResponse.json({ error: leaveInsertError.message }, { status: 500 })
    }
  }

  const { error: auditInsertError } = await supabaseAdmin.from('audit_logs').insert({
    actor_name: 'Admin',
    action: `Demo session started (${role})`,
    target_table: 'demo_sessions',
    details: 'A temporary demo session was started.',
    demo_session_id: sessionId,
  })

  if (auditInsertError) {
    return NextResponse.json({ error: auditInsertError.message }, { status: 500 })
  }

  const res = NextResponse.json({ ok: true, role })
  const cookieOpts = {
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 60 * 30, // 30 minutes
  }

  res.cookies.set('demo_session_id', sessionId, cookieOpts)
  res.cookies.set('demo_role', role, cookieOpts)

  return res
}