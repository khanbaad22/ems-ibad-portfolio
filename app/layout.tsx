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

export const instant = false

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
        <Navbar />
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