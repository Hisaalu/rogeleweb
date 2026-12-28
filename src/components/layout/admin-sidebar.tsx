'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import Link from 'next/link'
import { Menu } from 'lucide-react'
import { BrandLogo } from '@/components/brand/brand-logo'
import { useBranding } from '@/components/brand/brand-provider'
import { cn } from '@/lib/utils'
import { AdminSidebarNav } from './admin-sidebar-nav'
import { useMountTransition } from './use-mounted-transition'

function useIsDark(): boolean {
  const [isDark, setIsDark] = useState(false)

  useEffect(() => {
    const root = document.documentElement
    const check = () => setIsDark(root.classList.contains('dark'))
    check()

    const observer = new MutationObserver(check)
    observer.observe(root, { attributes: true, attributeFilter: ['class'] })
    return () => observer.disconnect()
  }, [])

  return isDark
}

function buildSurface(
  brandColor: string,
  isDark: boolean,
): CSSProperties | undefined {
  if (!/^#[0-9a-fA-F]{6}$/.test(brandColor)) {
    return undefined
  }

  const mixPct = isDark ? 18 : 10

  return {
    backgroundColor: `color-mix(in srgb, ${brandColor} ${mixPct}%, hsl(var(--card)))`,
  }
}

function SidebarBody({
  collapsed,
  onNavigate,
  onToggleCollapsed,
}: {
  collapsed: boolean
  onNavigate?: () => void
  onToggleCollapsed?: () => void
}) {
  return (
    <>
      <div
        className={cn(
          'flex h-16 shrink-0 items-center border-b border-border transition-all duration-200',
          collapsed ? 'justify-center' : 'gap-3 px-4',
        )}
      >
        {onToggleCollapsed && (
          <button
            type="button"
            onClick={onToggleCollapsed}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <Menu size={20} />
          </button>
        )}

        {!collapsed && (
          <Link
            href="/admin"
            onClick={onNavigate}
            className="min-w-0 rounded-md transition hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
            aria-label="Admin dashboard"
          >
            <BrandLogo size={32} />
          </Link>
        )}
      </div>
      <div className="flex min-h-0 flex-1 flex-col">
        <AdminSidebarNav collapsed={collapsed} onNavigate={onNavigate} />
      </div>
    </>
  )
}

export function AdminSidebar({
  collapsed,
  onToggleCollapsed,
}: {
  collapsed: boolean
  mobileOpen?: boolean
  onClose?: () => void
  onToggleCollapsed: () => void
}) {
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false)
  const mounted = useMountTransition(mobileDrawerOpen)
  const drawerRef = useRef<HTMLDivElement>(null)
  const isDark = useIsDark()
  const branding = useBranding()
  const surface = buildSurface(branding.colorPrimary, isDark)

  const closeMobileDrawer = () => setMobileDrawerOpen(false)

  useEffect(() => {
    if (!mobileDrawerOpen) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    drawerRef.current
      ?.querySelector<HTMLElement>('a[href], button:not([disabled])')
      ?.focus()

    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        closeMobileDrawer()
        return
      }
      if (e.key !== 'Tab' || !drawerRef.current) return
      const focusables = drawerRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )
      if (focusables.length === 0) return
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      document.removeEventListener('keydown', onKey)
    }
  }, [mobileDrawerOpen])

  return (
    <>
      {/* Mobile / small screens: always-visible icon rail; top Menu button opens full sidebar */}
      <aside
        aria-label="Admin navigation"
        className="fixed inset-y-0 left-0 z-40 flex w-16 flex-col border-r border-border bg-card shadow-sm lg:hidden"
        style={surface}
      >
        <div className="flex h-16 shrink-0 items-center justify-center border-b border-border">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
            aria-label="Open sidebar"
          >
            <Menu size={20} />
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col">
          <AdminSidebarNav collapsed />
        </div>
      </aside>

      {/* Mobile slide-over drawer matching desktop expanded sidebar */}
      {mounted && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Admin navigation"
        >
          <div
            className={cn(
              'fixed inset-0 bg-background/80 backdrop-blur-sm transition-opacity duration-300',
              mobileDrawerOpen ? 'opacity-100' : 'opacity-0',
            )}
            onClick={closeMobileDrawer}
            aria-hidden="true"
          />

          <aside
            ref={drawerRef}
            className={cn(
              'relative flex w-72 max-w-[80vw] flex-col border-r border-border bg-card shadow-2xl transition-transform duration-300 ease-in-out',
              mobileDrawerOpen ? 'translate-x-0' : '-translate-x-full',
            )}
            style={surface}
          >
            <SidebarBody
              collapsed={false}
              onNavigate={closeMobileDrawer}
              onToggleCollapsed={closeMobileDrawer}
            />
          </aside>
        </div>
      )}

      {/* Desktop: collapsible sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-border bg-card shadow-sm transition-[width] duration-200 lg:flex',
          collapsed ? 'w-20' : 'w-72',
        )}
        style={surface}
      >
        <SidebarBody
          collapsed={collapsed}
          onToggleCollapsed={onToggleCollapsed}
        />
      </aside>
    </>
  )
}