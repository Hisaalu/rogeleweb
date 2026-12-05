'use client'

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  LayoutDashboard,
  BookOpen,
  HelpCircle,
  ClipboardList,
  Bell,
  type LucideIcon,
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { getUnreadCountClient } from '@/lib/notifications.client'
import { cn } from '@/lib/utils'
import type { SessionUser } from '@/lib/auth'

export interface BottomNavDestination {
  key: 'dashboard' | 'lessons' | 'quizzes' | 'homework' | 'notifications'
  label: string
  href?: string
  icon: LucideIcon
}

export interface LiquidGlassScrollConfig {
  scrollThresholdPx: number
  topResetPx: number
  hideDelayMs: number
}

const DEFAULT_SCROLL_CONFIG: LiquidGlassScrollConfig = {
  scrollThresholdPx: 12,
  topResetPx: 24,
  hideDelayMs: 0,
}

const UNREAD_POLL_MS = 30_000
const UNREAD_STALE_MS = 10_000
const UNREAD_BADGE_CAP = 99

function resolveDestinations(role: SessionUser['role']): BottomNavDestination[] {
  const prefix = role === 'teacher' ? '/teacher' : '/learner'
  return [
    {
      key: 'dashboard',
      label: 'Dashboard',
      href: `${prefix}/dashboard`,
      icon: LayoutDashboard,
    },
    {
      key: 'lessons',
      label: 'Lessons',
      href: `${prefix}/lessons`,
      icon: BookOpen,
    },
    {
      key: 'quizzes',
      label: 'Quizzes',
      href: `${prefix}/quizzes`,
      icon: HelpCircle,
    },
    {
      key: 'homework',
      label: 'Homework',
      href: `${prefix}/homework`,
      icon: ClipboardList,
    },
    {
      key: 'notifications',
      label: 'Notifications',
      icon: Bell,
    },
  ]
}

function isDestinationActive(pathname: string, href?: string): boolean {
  if (!href) return false
  return pathname === href || pathname.startsWith(`${href}/`)
}

export const LiquidGlassBottomNav = memo(function LiquidGlassBottomNav({
  user,
  onOpenNotifications,
  scrollConfig = DEFAULT_SCROLL_CONFIG,
}: {
  user: SessionUser
  onOpenNotifications?: () => void
  scrollConfig?: LiquidGlassScrollConfig
}) {
  const pathname = usePathname()
  const router = useRouter()
  const [hidden, setHidden] = useState(false)
  const [activeKey, setActiveKey] = useState<BottomNavDestination['key'] | null>(null)
  const [pressedKey, setPressedKey] = useState<BottomNavDestination['key'] | null>(null)

  const lastScrollYRef = useRef(0)
  const accumulatedDeltaRef = useRef(0)
  const rafIdRef = useRef<number | null>(null)
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const scrollContainerRef = useRef<EventTarget | null>(null)

  const destinations = useMemo(() => resolveDestinations(user.role), [user.role])

  const { data: unreadCount = 0 } = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: getUnreadCountClient,
    refetchInterval: UNREAD_POLL_MS,
    staleTime: UNREAD_STALE_MS,
  })

  useEffect(() => {
    setActiveKey(null)
    setPressedKey(null)
    setHidden(false)
    lastScrollYRef.current = 0
    accumulatedDeltaRef.current = 0
  }, [pathname])

  const setVisibility = useCallback(
    (nextHidden: boolean) => {
      if (hideTimerRef.current) {
        clearTimeout(hideTimerRef.current)
        hideTimerRef.current = null
      }

      if (nextHidden && scrollConfig.hideDelayMs > 0) {
        hideTimerRef.current = setTimeout(() => {
          setHidden(true)
        }, scrollConfig.hideDelayMs)
        return
      }

      setHidden((prev) => (prev === nextHidden ? prev : nextHidden))
    },
    [scrollConfig.hideDelayMs],
  )

  useEffect(() => {
    const readScrollTop = (target: EventTarget | null): number => {
      if (target instanceof HTMLElement) {
        return target.scrollTop
      }
      if (typeof window !== 'undefined') {
        return window.scrollY || document.documentElement.scrollTop || 0
      }
      return 0
    }

    const evaluateScroll = () => {
      rafIdRef.current = null
      const currentY = Math.max(0, readScrollTop(scrollContainerRef.current))
      const prevY = lastScrollYRef.current
      const delta = currentY - prevY
      lastScrollYRef.current = currentY

      if (currentY <= scrollConfig.topResetPx) {
        accumulatedDeltaRef.current = 0
        setVisibility(false)
        return
      }

      if (
        (delta > 0 && accumulatedDeltaRef.current < 0) ||
        (delta < 0 && accumulatedDeltaRef.current > 0)
      ) {
        accumulatedDeltaRef.current = 0
      }
      accumulatedDeltaRef.current += delta

      if (accumulatedDeltaRef.current >= scrollConfig.scrollThresholdPx) {
        accumulatedDeltaRef.current = 0
        setVisibility(true)
      } else if (accumulatedDeltaRef.current <= -scrollConfig.scrollThresholdPx) {
        accumulatedDeltaRef.current = 0
        setVisibility(false)
      }
    }

    const handleScroll = (event: Event) => {
      const target = event.target
      if (target instanceof HTMLElement && target.scrollHeight > target.clientHeight + 1) {
        scrollContainerRef.current = target
      } else if (target === document || target === window) {
        scrollContainerRef.current = window
      }

      if (rafIdRef.current === null) {
        rafIdRef.current = requestAnimationFrame(evaluateScroll)
      }
    }

    lastScrollYRef.current =
      typeof window !== 'undefined' ? Math.max(0, window.scrollY || 0) : 0

    window.addEventListener('scroll', handleScroll, { passive: true })
    document.addEventListener('scroll', handleScroll, { passive: true, capture: true })

    return () => {
      window.removeEventListener('scroll', handleScroll)
      document.removeEventListener('scroll', handleScroll, { capture: true })
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current)
      }
      if (hideTimerRef.current) {
        clearTimeout(hideTimerRef.current)
      }
    }
  }, [scrollConfig.scrollThresholdPx, scrollConfig.topResetPx, setVisibility])

  const selectedIndex = useMemo(() => {
    if (activeKey) {
      return destinations.findIndex((d) => d.key === activeKey)
    }
    return destinations.findIndex((d) => isDestinationActive(pathname, d.href))
  }, [activeKey, destinations, pathname])

  function handleDestinationSelect(item: BottomNavDestination) {
    setActiveKey(item.key)
    if (item.key === 'notifications') {
      if (onOpenNotifications) {
        onOpenNotifications()
        return
      }
      const bellButton = document.querySelector<HTMLButtonElement>(
        'button[aria-label="Notifications"]',
      )
      bellButton?.click()
      return
    }
    if (item.href) {
      router.push(item.href)
    }
  }

  return (
    <nav
      aria-label="Primary mobile navigation"
      className={cn(
        'fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-[21rem] px-3 transition-[transform,opacity] duration-300 ease-out motion-reduce:transition-none sm:max-w-[23rem] lg:hidden',
        'pb-[max(0.625rem,env(safe-area-inset-bottom))]',
        hidden
          ? 'pointer-events-none translate-y-24 opacity-0'
          : 'pointer-events-auto translate-y-0 opacity-100',
      )}
    >
      <div
        className={cn(
          'relative rounded-full p-1.5',
          'bg-background/55 backdrop-blur-2xl backdrop-saturate-200 dark:bg-card/55',
          'border border-white/55 dark:border-white/15',
          'shadow-[0_18px_38px_-10px_rgba(0,0,0,0.22),0_4px_12px_-2px_rgba(0,0,0,0.10),inset_0_1px_0_rgba(255,255,255,0.65),inset_0_-1px_0_rgba(0,0,0,0.06)]',
          'dark:shadow-[0_18px_38px_-10px_rgba(0,0,0,0.65),0_4px_12px_-2px_rgba(0,0,0,0.40),inset_0_1px_0_rgba(255,255,255,0.18),inset_0_-1px_0_rgba(0,0,0,0.45)]',
        )}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-white/90 to-transparent dark:via-white/35"
        />

        <div className="relative grid grid-cols-5 items-center">
          {selectedIndex >= 0 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 w-1/5 px-0.5 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
              style={{
                transform: `translate3d(${selectedIndex * 100}%, 0, 0)`,
              }}
            >
              <div
                className={cn(
                  'relative h-full w-full overflow-hidden rounded-full transition-transform duration-200 motion-reduce:transition-none',
                  pressedKey ? 'scale-95' : 'scale-100',
                  'border border-white/75 dark:border-white/25',
                )}
                style={{
                  background:
                    'linear-gradient(180deg, color-mix(in srgb, hsl(var(--background)) 78%, rgba(255,255,255,0.55)) 0%, color-mix(in srgb, hsl(var(--background)) 38%, transparent) 100%)',
                  boxShadow:
                    '0 6px 16px -4px rgba(0,0,0,0.16), 0 1px 3px rgba(0,0,0,0.08), inset 0 1.5px 1px rgba(255,255,255,0.85), inset 0 -1.5px 2px rgba(0,0,0,0.07)',
                }}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-2 top-0.5 h-2 rounded-full bg-gradient-to-b from-white/75 to-transparent dark:from-white/30"
                />
              </div>
            </div>
          )}

          {destinations.map((item) => {
            const Icon = item.icon
            const isRouteActive = isDestinationActive(pathname, item.href)
            const isSelected = activeKey ? activeKey === item.key : isRouteActive
            const showBadge = item.key === 'notifications' && unreadCount > 0

            const content = (
              <>
                <span className="relative z-10 flex items-center justify-center">
                  <Icon
                    size={20}
                    strokeWidth={isSelected ? 2.35 : 1.85}
                    className={cn(
                      'h-[19px] w-[19px] transition-all duration-200 sm:h-5 sm:w-5 motion-reduce:transition-none',
                      isSelected
                        ? 'scale-110 text-foreground drop-shadow-[0_1px_1px_rgba(255,255,255,0.4)] dark:drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]'
                        : 'text-muted-foreground group-hover:text-foreground',
                    )}
                  />
                  {showBadge && (
                    <span
                      className="absolute -right-2 -top-1.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full px-1 text-[9px] font-bold leading-none text-white"
                      style={{
                        backgroundColor: 'var(--brand-accent)',
                        boxShadow: '0 0 0 1.5px hsl(var(--background))',
                      }}
                    >
                      {unreadCount > UNREAD_BADGE_CAP
                        ? `${UNREAD_BADGE_CAP}+`
                        : unreadCount}
                    </span>
                  )}
                </span>

                <span className="sr-only">{item.label}</span>
              </>
            )

            const sharedClassName = cn(
              'group relative z-10 flex h-11 min-w-0 items-center justify-center rounded-full',
              'transition-transform duration-150 active:scale-95 motion-reduce:transition-none',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            )

            if (item.href) {
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  onPointerDown={() => setPressedKey(item.key)}
                  onPointerUp={() => setPressedKey(null)}
                  onPointerCancel={() => setPressedKey(null)}
                  onClick={() => setActiveKey(item.key)}
                  aria-current={isRouteActive ? 'page' : undefined}
                  aria-label={item.label}
                  title={item.label}
                  className={sharedClassName}
                >
                  {content}
                </Link>
              )
            }

            return (
              <button
                key={item.key}
                type="button"
                onPointerDown={() => setPressedKey(item.key)}
                onPointerUp={() => setPressedKey(null)}
                onPointerCancel={() => setPressedKey(null)}
                onClick={() => handleDestinationSelect(item)}
                aria-label={item.label}
                title={item.label}
                className={sharedClassName}
              >
                {content}
              </button>
            )
          })}
        </div>
      </div>
    </nav>
  )
})