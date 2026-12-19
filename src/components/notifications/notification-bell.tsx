import React, { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { Bell, Check, X } from 'lucide-react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  listNotificationsClient,
  getUnreadCountClient,
  markAllNotificationsReadClient,
  markNotificationReadClient,
} from '@/lib/notifications.client'
import { cn } from '@/lib/utils'
import { NotificationList } from './notification-list'

export function NotificationBell({
  compact = false,
  viewAllHref = '/notifications',
}: {
  compact?: boolean
  viewAllHref?: string
}) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [badgePulse, setBadgePulse] = useState(false)
  const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({})
  const ref = useRef<HTMLDivElement>(null)
  const prevUnreadRef = useRef<number | null>(null)

  useEffect(() => {
    setMounted(true)
  }, [])

  const { data: unreadCount = 0 } = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: getUnreadCountClient,
    refetchInterval: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    staleTime: Infinity,
  })

  useEffect(() => {
    if (
      prevUnreadRef.current !== null &&
      unreadCount > prevUnreadRef.current &&
      unreadCount > 0
    ) {
      setBadgePulse(true)
      const timer = setTimeout(() => setBadgePulse(false), 300)
      prevUnreadRef.current = unreadCount
      return () => clearTimeout(timer)
    }
    prevUnreadRef.current = unreadCount
  }, [unreadCount])

  const { data: notifications = [], isLoading } = useQuery({
    queryKey: ['notifications', 'preview'],
    queryFn: () => listNotificationsClient({ per_page: 10 }),
    enabled: open,
    staleTime: 10_000,
  })

  const markAllMutation = useMutation({
    mutationFn: markAllNotificationsReadClient,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
    },
  })

  const markOneMutation = useMutation({
    mutationFn: markNotificationReadClient,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
    },
  })

  function toggleExpand(id: number, e?: React.MouseEvent) {
    e?.stopPropagation()
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  useEffect(() => {
    if (open) {
      const original = document.body.style.overflow
      document.body.style.overflow = 'hidden'
      return () => {
        document.body.style.overflow = original
      }
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    function onPointerDown(e: PointerEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        const popup = document.getElementById('notification-popup')
        if (popup && popup.contains(e.target as Node)) return
        setOpen(false)
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  function handleNotificationClick(notification: any) {
    if (!notification.is_read) {
      markOneMutation.mutate(notification.id)
    }
    setOpen(false)
    if (notification.link) {
      router.push(notification.link)
    } else {
      router.push('/notifications')
    }
  }

  function handleViewAll(e: React.MouseEvent) {
    e.preventDefault()
    setOpen(false)
    router.push(viewAllHref)
  }

  const badgeLabel = unreadCount > 20 ? '20+' : String(unreadCount)

  const popup = open ? (
    <div className="pointer-events-none fixed inset-0 z-[100] flex flex-col justify-end sm:items-end sm:justify-start sm:pr-4 sm:pt-[72px]">
      <div
        className="pointer-events-auto absolute inset-0 sm:hidden"
        style={{ backgroundColor: 'color-mix(in srgb, hsl(var(--background)) 80%, transparent)' }}
        onClick={() => setOpen(false)}
      />

      <div
        id="notification-popup"
        role="menu"
        className={cn(
          'pointer-events-auto relative flex max-h-[85vh] w-full flex-col overflow-hidden rounded-b-none rounded-t-md border border-border bg-card shadow-2xl',
          'sm:max-h-[calc(100vh-90px)] sm:w-[380px] sm:rounded-md sm:border-border'
        )}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-border px-4 py-3 sm:px-5 sm:py-4">
          <h3 className="font-semibold text-foreground">Notifications</h3>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllMutation.mutate()}
                disabled={markAllMutation.isPending}
                className="flex items-center gap-1 text-xs font-semibold transition hover:opacity-80 disabled:opacity-50"
                style={{ color: 'var(--brand-primary)' }}
              >
                <Check size={14} />
                <span className="hidden sm:inline">Mark all read</span>
                <span className="sm:hidden">Mark all</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="ml-1 flex h-7 w-7 items-center justify-center rounded-full bg-muted text-muted-foreground transition hover:bg-muted/80 sm:hidden"
              aria-label="Close notifications"
            >
              <X size={14} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain">
          {isLoading ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              Loading notifications...
            </div>
          ) : notifications.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted-foreground">
              You have no notifications.
            </div>
          ) : (
            <NotificationList
              notifications={notifications}
              onItemClick={handleNotificationClick}
              compact
              expandedIds={expandedIds}
              onToggleExpand={toggleExpand}
            />
          )}
        </div>

        <div className="shrink-0 border-t border-border p-2">
          <button
            onClick={handleViewAll}
            className="block w-full rounded-md py-2.5 text-center text-sm font-semibold transition hover:bg-muted"
            style={{ color: 'var(--brand-primary)' }}
          >
            View all notifications
          </button>
        </div>
      </div>
    </div>
  ) : null

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={
          unreadCount > 0
            ? `Notifications (${unreadCount} unread)`
            : 'Notifications'
        }
        aria-expanded={open}
        className={cn(
          'relative flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground sm:h-10 sm:w-10',
          compact && 'h-8 w-8 sm:h-9 sm:w-9',
        )}
      >
        <Bell size={compact ? 18 : 20} />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-bold leading-none tabular-nums text-white transition-transform duration-200',
              unreadCount > 9 && 'w-auto min-w-[20px] px-1',
              badgePulse && 'scale-110'
            )}
            style={{
              backgroundColor: 'var(--brand-accent)',
              boxShadow: '0 0 0 1.5px hsl(var(--background))',
            }}
          >
            {badgeLabel}
          </span>
        )}
      </button>
      {mounted && popup ? createPortal(popup, document.body) : null}
    </div>
  )
}