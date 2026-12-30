'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { CalendarDays, LayoutDashboard, LogIn, LogOut, Users } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

type Role = 'admin' | 'employee'
type Identity = { email: string | null; role: Role | null; employeeId: string | null }

const adminNavItems = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/employees', label: 'Employees', icon: Users },
  { href: '/leaves', label: 'Time off', icon: CalendarDays },
]

const loggedOutNavItems = [
  { href: '/login', label: 'Sign in', icon: LogIn },
]

export function Navbar() {
  const supabase = useMemo(() => createClient(), [])
  const pathname = usePathname()
  const router = useRouter()
  const [identity, setIdentity] = useState<Identity | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [authError, setAuthError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    async function loadIdentity() {
      const { data: { user }, error: userError } = await supabase.auth.getUser()
      if (!active) return

      if (userError && userError.name !== 'AuthSessionMissingError') {
        setAuthError(userError.message)
        setIdentity(null)
        setAuthLoading(false)
        return
      }

      if (userError?.name === 'AuthSessionMissingError' || !user) {
        setAuthError(null)
        setIdentity(null)
        setAuthLoading(false)
        return
      }

      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role, employee_id')
        .eq('user_id', user.id)
        .maybeSingle()

      if (!active) return

      if (profileError) {
        setAuthError(profileError.message)
        setIdentity({ email: user.email ?? null, role: null, employeeId: null })
      } else if (profile?.role === 'admin' || profile?.role === 'employee') {
        setAuthError(null)
        setIdentity({
          email: user.email ?? null,
          role: profile.role,
          employeeId: typeof profile.employee_id === 'string' ? profile.employee_id : null,
        })
      } else {
        setAuthError('This account has no assigned EMS role.')
        setIdentity({ email: user.email ?? null, role: null, employeeId: null })
      }

      setAuthLoading(false)
    }

    void loadIdentity()
    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      window.setTimeout(() => {
        void loadIdentity()
      }, 0)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [supabase])

  async function handleSignOut() {
    setAuthError(null)
    const { error } = await supabase.auth.signOut()
    if (error) {
      setAuthError(error.message)
      return
    }

    setIdentity(null)
    router.replace('/login')
    router.refresh()
  }

  const navItems = identity?.role === 'admin'
    ? adminNavItems
    : identity?.role === 'employee'
      ? [
          ...(identity.employeeId
            ? [{ href: `/employees/${identity.employeeId}`, label: 'My profile', icon: Users }]
            : []),
          { href: '/leaves', label: 'My time off', icon: CalendarDays },
        ]
      : identity || authLoading
        ? []
        : loggedOutNavItems

  return (
    <nav aria-label="Primary navigation" className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-3 text-slate-900">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-blue-700 text-xs font-bold tracking-wide text-white">
            PO
          </span>
          <span>
            <span className="block text-sm font-semibold tracking-tight">People Operations</span>
            <span className="hidden text-xs text-slate-500 sm:block">Workforce management</span>
          </span>
        </Link>

        <div className="flex items-center gap-1 overflow-x-auto sm:gap-2">
          {navItems.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || (href !== '/' && pathname.startsWith(`${href}/`))
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-blue-50 text-blue-800'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            )
          })}
          {identity && (
            <>
              {identity.email && (
                <span className="hidden max-w-40 truncate px-2 text-xs text-slate-500 md:block">
                  {identity.email}
                </span>
              )}
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </>
          )}
        </div>
      </div>
      {authError && (
        <p role="alert" className="mx-auto max-w-5xl px-6 pb-2 text-xs text-red-700 md:px-10">
          Authentication status could not be refreshed: {authError}
        </p>
      )}
    </nav>
  )
}
