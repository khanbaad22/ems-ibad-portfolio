'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

const demoAccounts = {
  admin: {
    email: process.env.NEXT_PUBLIC_DEMO_ADMIN_EMAIL,
    password: process.env.NEXT_PUBLIC_DEMO_ADMIN_PASSWORD,
  },
  employee: {
    email: process.env.NEXT_PUBLIC_DEMO_EMPLOYEE_EMAIL,
    password: process.env.NEXT_PUBLIC_DEMO_EMPLOYEE_PASSWORD,
  },
}

export default function LoginPage() {
  const supabase = useMemo(() => createClient(), [])
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function signIn(
    credentials: { email: string; password: string },
    demoRole?: keyof typeof demoAccounts
  ) {
    setSubmitting(true)
    setError(null)

    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: credentials.email,
        password: credentials.password,
      })

      if (signInError) {
        setError(signInError.message)
        return
      }

      const { data: { user }, error: userError } = await supabase.auth.getUser()
      if (userError || !user) {
        setError(userError?.message ?? 'Could not verify the signed-in account.')
        return
      }

      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role')
        .eq('user_id', user.id)
        .maybeSingle()

      if (profileError || !profile || (profile.role !== 'admin' && profile.role !== 'employee')) {
        const { error: signOutError } = await supabase.auth.signOut()
        const profileMessage = profileError?.message
          ?? 'This account has no assigned EMS role. Ask an administrator to provision it.'
        setError(
          signOutError
            ? `${profileMessage} Sign-out also failed: ${signOutError.message}`
            : profileMessage
        )
        return
      }

      if (demoRole && profile.role !== demoRole) {
        setError(`The configured ${demoRole} demo account does not have the expected role.`)
        return
      }

      if (demoRole) {
        const demoResponse = await fetch('/api/demo-login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ role: profile.role }),
        })
        const demoResult = await demoResponse.json() as { error?: string }
        if (!demoResponse.ok) {
          setError(demoResult.error ?? 'Unable to start the demo session.')
          return
        }
      }

      router.replace(profile.role === 'admin' ? '/' : '/leaves')
      router.refresh()
    } catch (signInError) {
      setError(
        signInError instanceof Error
          ? signInError.message
          : 'Unable to sign in. Please try again.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  function signInDemo(role: keyof typeof demoAccounts) {
    const credentials = demoAccounts[role]
    if (!credentials.email || !credentials.password) {
      setError('Demo sign-in is not configured. Set its email and password in the app environment.')
      return
    }

    void signIn({ email: credentials.email, password: credentials.password }, role)
  }

  return (
    <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-slate-50 px-5 py-10 text-slate-900 sm:px-8">
      <section className="w-full max-w-md space-y-6 rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-8">
        <header>
          <div className="mb-6 flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-blue-700 text-xs font-bold tracking-wide text-white">
              PO
            </span>
            <span>
              <span className="block text-sm font-semibold">People Operations</span>
              <span className="block text-xs text-slate-500">Workforce management</span>
            </span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Sign in with your work account to access employee and time-off tools.
          </p>
        </header>

        {error && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            void signIn({ email: email.trim(), password })
          }}
        >
          <label className="block space-y-1 text-sm font-medium">
            Work email
            <input
              required
              type="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 font-normal"
            />
          </label>

          <label className="block space-y-1 text-sm font-medium">
            Password
            <input
              required
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 font-normal"
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-blue-800 disabled:opacity-50"
          >
            {submitting ? 'Signing in...' : 'Sign in to your account'}
          </button>
        </form>

        <div className="space-y-3 border-t border-slate-200 pt-5">
          <div>
            <p className="text-sm font-semibold">Explore the demo</p>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              Choose a sample account to explore role-specific features.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => signInDemo('admin')}
              className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50 disabled:opacity-50"
            >
              Administrator demo
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => signInDemo('employee')}
              className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50 disabled:opacity-50"
            >
              Employee demo
            </button>
          </div>
          <p className="text-xs leading-5 text-slate-500">
            Each demo opens an isolated temporary session that auto-resets after 30 minutes. Do not enter real employee information.
          </p>
        </div>
      </section>
    </main>
  )
}