import { NextResponse } from 'next/server'
import { getDemoContext } from '@/lib/supabase/demo'

const employeeFields = 'id, full_name, email, department, role, status, hire_date'

export async function GET() {
  const context = await getDemoContext()
  if (!context.ok) {
    return NextResponse.json({ error: context.error }, { status: context.status })
  }
  if (context.role !== 'admin') {
    return NextResponse.json({ error: 'Only administrators can manage employees.' }, { status: 403 })
  }

  const { data, error } = await context.supabaseAdmin
    .from('employees')
    .select(employeeFields)
    .eq('demo_session_id', context.sessionId)
    .order('full_name', { ascending: true })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({ data })
}

export async function POST(request: Request) {
  const context = await getDemoContext()
  if (!context.ok) {
    return NextResponse.json({ error: context.error }, { status: context.status })
  }
  if (context.role !== 'admin') {
    return NextResponse.json({ error: 'Only administrators can add employees.' }, { status: 403 })
  }

  let employee: {
    full_name?: string
    email?: string
    department?: string
    role?: string
    status?: string
    hire_date?: string
  }
  try {
    employee = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
  }

  const { data, error } = await context.supabaseAdmin
    .from('employees')
    .insert({
      full_name: employee.full_name,
      email: employee.email,
      department: employee.department,
      role: employee.role,
      status: employee.status,
      hire_date: employee.hire_date,
      demo_session_id: context.sessionId,
    })
    .select('id')
    .single()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const { error: auditError } = await context.supabaseAdmin.from('audit_logs').insert({
    actor_name: 'Admin',
    action: 'ADDED_EMPLOYEE',
    target_table: 'employees',
    target_id: data.id,
    details: `Added ${employee.full_name} to ${employee.department}`,
    demo_session_id: context.sessionId,
  })

  return NextResponse.json({ data, auditError: auditError?.message ?? null })
}

export async function PATCH(request: Request) {
  const context = await getDemoContext()
  if (!context.ok) {
    return NextResponse.json({ error: context.error }, { status: context.status })
  }
  if (context.role !== 'admin') {
    return NextResponse.json({ error: 'Only administrators can update employees.' }, { status: 403 })
  }

  let body: {
    id?: string
    employee?: {
      full_name?: string
      email?: string
      department?: string
      role?: string
      status?: string
      hire_date?: string
    }
  }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
  }

  if (!body.id || !body.employee) {
    return NextResponse.json({ error: 'Employee id and fields are required.' }, { status: 400 })
  }

  const { data, error } = await context.supabaseAdmin
    .from('employees')
    .update(body.employee)
    .eq('id', body.id)
    .eq('demo_session_id', context.sessionId)
    .select('id')
    .maybeSingle()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  if (!data) {
    return NextResponse.json({ error: 'Employee not found in this demo session.' }, { status: 404 })
  }

  const { error: auditError } = await context.supabaseAdmin.from('audit_logs').insert({
    actor_name: 'Admin',
    action: 'UPDATED_EMPLOYEE',
    target_table: 'employees',
    target_id: data.id,
    details: `Updated ${body.employee.full_name} (${body.employee.status})`,
    demo_session_id: context.sessionId,
  })

  return NextResponse.json({ data, auditError: auditError?.message ?? null })
}
