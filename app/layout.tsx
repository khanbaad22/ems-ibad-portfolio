import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import { Suspense } from 'react'
import './globals.css'
import { Navbar } from '@/components/navbar'

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
})

export const metadata: Metadata = {
  title: 'People Operations | Workforce Management',
  description: 'A workforce management system for employee records, time off, and approvals.',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="bg-slate-50 font-sans text-slate-900 antialiased">
        <Suspense
          fallback={
            <nav aria-label="Primary navigation" className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
              <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-5 sm:px-8">
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-blue-700 text-xs font-bold tracking-wide text-white">
                  PO
                </span>
                <span className="text-sm font-semibold tracking-tight">People Operations</span>
              </div>
            </nav>
          }
        >
          <Navbar />
        </Suspense>
        <Suspense
          fallback={
            <main className="mx-auto max-w-5xl px-6 py-10 text-sm text-slate-500">
              Loading your workspace...
            </main>
          }
        >
          {children}
        </Suspense>
      </body>
    </html>
  )
}