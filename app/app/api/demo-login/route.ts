import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(req: Request) {
  const { role } = await req.json();
  if (role !== 'admin' && role !== 'employee') {
    return NextResponse.json({ error: 'Invalid role' }, { status: 400 });
  }

  const sessionId = `demo_${crypto.randomUUID()}`;

  // Clone seed employees (where demo_session_id is NULL)
  const { data: seedEmployees } = await supabaseAdmin
    .from('employees')
    .select('name, email, department, role, status, hire_date')
    .is('demo_session_id', null);

  if (seedEmployees?.length) {
    await supabaseAdmin.from('employees').insert(
      seedEmployees.map((emp) => ({ ...emp, demo_session_id: sessionId }))
    );
  }

  // Clone seed leave requests
  const { data: seedLeaves } = await supabaseAdmin
    .from('leave_requests')
    .select('employee_name, leave_type, start_date, end_date, status, reason')
    .is('demo_session_id', null);

  if (seedLeaves?.length) {
    await supabaseAdmin.from('leave_requests').insert(
      seedLeaves.map((leave) => ({ ...leave, demo_session_id: sessionId }))
    );
  }

  // Record session start in audit log
  await supabaseAdmin.from('audit_logs').insert({
    action: `Demo session started (${role})`,
    demo_session_id: sessionId,
  });

  const res = NextResponse.json({ ok: true, role });
  const cookieOpts = {
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 60 * 30, // 30 minutes
  };

  res.cookies.set('demo_session_id', sessionId, cookieOpts);
  res.cookies.set('demo_role', role, cookieOpts);

  return res;
}