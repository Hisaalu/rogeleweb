'use client'

import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { useRouter } from 'nextjs-toploader/app'
import { ArrowLeft, Menu } from 'lucide-react'
import { AdminSidebar } from '@/components/layout/admin-sidebar'
import { AdminHeader } from '@/components/layout/admin-header'
import {
  PageHeaderProvider,
  usePageHeader,
} from '@/components/layout/page-header-context'
import { cn } from '@/lib/utils'
import type { SessionUser } from '@/lib/auth'

const COLLAPSE_KEY = 'rogele.admin.sidebar.collapsed'

function AdminShellInner({
  user,
  children,
  contextChip,
}: {
  user: SessionUser
  children: ReactNode
  contextChip?: ReactNode
}) {
  const router = useRouter()
  const { header } = usePageHeader()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(COLLAPSE_KEY) === '1')
    } catch {
      setCollapsed(false)
    }
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (!hydrated) return
    try {
      window.localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0')
    } catch {
      /* ignore */
    }
  }, [collapsed, hydrated])

  const toggleCollapsed = useCallback(() => setCollapsed((c) => !c), [])

  const handleBack = () => {
    if (header?.strict && header.fallbackHref) {
      router.push(header.fallbackHref)
      return
    }
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back()
      return
    }
    if (header?.fallbackHref) {
      router.push(header.fallbackHref)
    }
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <AdminSidebar
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
        onToggleCollapsed={toggleCollapsed}
      />

      <div
        className={cn(
          'transition-[padding] duration-200',
          collapsed ? 'lg:pl-20' : 'lg:pl-72',
        )}
      >
        {header ? (
          <header className="sticky top-0 z-30 grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-border bg-background/80 px-3 backdrop-blur-xl supports-[backdrop-filter]:bg-background/60 sm:px-5 lg:px-8">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-foreground transition hover:bg-muted lg:hidden"
                aria-label="Open menu"
              >
                <Menu size={22} />
              </button>

              {!header.hideBack && (
                <button
                  type="button"
                  onClick={handleBack}
                  aria-label="Go back"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-foreground transition hover:bg-muted"
                >
                  <ArrowLeft size={20} />
                </button>
              )}
            </div>

            <h1 className="truncate text-center text-base font-bold text-foreground sm:text-lg">
              {header.title}
            </h1>

            <div className="flex shrink-0 items-center justify-end gap-2">
              {header.action}
              {contextChip}
            </div>
          </header>
        ) : (
          <AdminHeader
            user={user}
            onMenuClick={() => setMobileOpen(true)}
            contextChip={contextChip}
          />
        )}

        <main className="px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  )
}

export function AdminShell({
  user,
  children,
  contextChip,
}: {
  user: SessionUser
  children: ReactNode
  contextChip?: ReactNode
}) {
  return (
    <PageHeaderProvider>
      <AdminShellInner user={user} contextChip={contextChip}>
        {children}
      </AdminShellInner>
    </PageHeaderProvider>
  )
}