'use client'

import { memo, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import {
  LayoutDashboard,
  BookOpen,
  BookmarkCheck,
  ClipboardList,
  HelpCircle,
  Bell,
  Rocket,
  User,
  Users,
  BarChart3,
  Settings,
  LogOut,
  MoreVertical,
  AlarmClock,
  type LucideIcon,
} from 'lucide-react'
import { BrandLogo } from '@/components/brand/brand-logo'
import { Avatar } from '@/components/ui/avatar'
import { useToast } from '@/components/ui/toast-provider'
import { getUnreadCountClient } from '@/lib/notifications.client'
import { uploadAvatarClient } from '@/lib/profile.client'
import { getInitials, cn } from '@/lib/utils'
import {
  isAnalyticsHintDismissed,
  dismissAnalyticsHint,
  toHintRole,
} from '@/lib/nav-hints'
import type { SessionUser } from '@/lib/auth'

interface NavItem {
  label: string
  href: string
  icon: LucideIcon
  isNew?: boolean
  isDiscount?: boolean
  isNotifications?: boolean
}

const TEACHER_NAV: NavItem[] = [
  { label: 'Dashboard', href: '/teacher/dashboard', icon: LayoutDashboard },
  { label: 'Students', href: '/teacher/students', icon: Users },
  { label: 'Analytics', href: '/teacher/analytics', icon: BarChart3, isNew: true },
  { label: 'Lessons', href: '/teacher/lessons', icon: BookOpen },
  { label: 'Quizzes', href: '/teacher/quizzes', icon: HelpCircle },
  { label: 'Homework', href: '/teacher/homework', icon: ClipboardList },
  { label: 'Notifications', href: '/notifications', icon: Bell, isNotifications: true },
  { label: 'Profile', href: '/teacher/profile', icon: User },
  { label: 'Settings', href: '/teacher/settings', icon: Settings },
]

const LEARNER_NAV: NavItem[] = [
  { label: 'Dashboard', href: '/learner/dashboard', icon: LayoutDashboard },
  { label: 'Premium', href: '/learner/subscription', icon: Rocket, isDiscount: true },
  { label: 'Analytics', href: '/learner/analytics', icon: BarChart3, isNew: true },
  { label: 'Lessons', href: '/learner/lessons', icon: BookOpen },
  { label: 'Quizzes', href: '/learner/quizzes', icon: HelpCircle },
  { label: 'Homework', href: '/learner/homework', icon: ClipboardList },
  { label: 'Notifications', href: '/notifications', icon: Bell, isNotifications: true },
  { label: 'Library', href: '/learner/bookmarks', icon: BookmarkCheck },
  { label: 'Profile', href: '/learner/profile', icon: User },
  { label: 'Settings', href: '/learner/settings', icon: Settings },
]

const accentBadgeStyle = {
  backgroundColor: 'var(--brand-accent)',
  color: '#ffffff',
} as const

const MAX_PHOTO_BYTES = 5 * 1024 * 1024

function extractPhotoUrl(value: unknown): string | null {
  if (typeof value === 'string' && value.trim()) {
    return value.trim()
  }
  if (typeof value === 'object' && value !== null) {
    const record = value as Record<string, unknown>
    for (const key of ['profile_photo', 'photo_url', 'avatar_url', 'url']) {
      const candidate = record[key]
      if (typeof candidate === 'string' && candidate.trim()) {
        return candidate.trim()
      }
    }
    if (typeof record.data === 'object' && record.data !== null) {
      return extractPhotoUrl(record.data)
    }
  }
  return null
}

export const Sidebar = memo(function Sidebar({
  user,
  hasActiveSubscription = false,
  subscriptionHref = '/learner/subscription',
  onPhotoUpdated,
}: {
  user: SessionUser
  hasActiveSubscription?: boolean
  subscriptionHref?: string
  onPhotoUpdated?: (photoUrl: string) => void
}) {
  const pathname = usePathname()
  const router = useRouter()
  const { showToast } = useToast()
  const items = user.role === 'teacher' ? TEACHER_NAV : LEARNER_NAV
  const analyticsHref =
    user.role === 'teacher' ? '/teacher/analytics' : '/learner/analytics'

  const dashboardHref =
    user.role === 'teacher' ? '/teacher/dashboard' : '/learner/dashboard'

  const hintRole = toHintRole(user.role)
  const [hintDismissed, setHintDismissed] = useState(true)
  const [menuOpen, setMenuOpen] = useState(false)
  const [avatarSrc, setAvatarSrc] = useState<string | null | undefined>(
    user.profile_photo,
  )
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [isScrolling, setIsScrolling] = useState(false)

  const menuContainerRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const { data: unreadCount = 0 } = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: getUnreadCountClient,
    refetchInterval: 30_000,
    staleTime: 10_000,
  })

  useEffect(() => {
    setAvatarSrc(user.profile_photo)
  }, [user.profile_photo, user.id])

  useEffect(() => {
    if (!hintRole) return
    setHintDismissed(isAnalyticsHintDismissed(hintRole))
  }, [hintRole])

  useEffect(() => {
    if (!hintRole || hintDismissed) return
    const onAnalytics =
      pathname === analyticsHref || pathname.startsWith(analyticsHref + '/')
    if (onAnalytics) {
      dismissAnalyticsHint(hintRole)
      setHintDismissed(true)
    }
  }, [pathname, analyticsHref, hintDismissed, hintRole])

  useEffect(() => {
    if (!menuOpen) return

    function onPointerDown(e: PointerEvent) {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setMenuOpen(false)
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setMenuOpen(false)
    }

    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current)
    }
  }, [])

  function handleNavScroll() {
    setIsScrolling(true)
    if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current)
    scrollTimerRef.current = setTimeout(() => setIsScrolling(false), 700)
  }

  async function handleLogout() {
    setMenuOpen(false)
    await fetch('/api/auth/logout', { method: 'POST' })
    router.replace('/login')
    router.refresh()
  }

  const canUploadPhoto = user.role === 'teacher' || hasActiveSubscription
  const hasPhoto = Boolean(avatarSrc && avatarSrc.trim())

  function handleAvatarClick() {
    if (uploadingPhoto) return
    if (!canUploadPhoto) {
      showToast('Pay to add or change your photo!', 'info', {
        title: 'Subscription required',
      })
      router.push(subscriptionHref)
      return
    }
    fileInputRef.current?.click()
  }

  async function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (fileInputRef.current) fileInputRef.current.value = ''
    if (!file) return

    if (!canUploadPhoto) {
      showToast('Subscribe to add or change your profile photo.', 'info', {
        title: 'Subscription required',
      })
      router.push(subscriptionHref)
      return
    }

    if (!file.type.startsWith('image/')) {
      showToast('Please select an image file.', 'error')
      return
    }

    if (file.size > MAX_PHOTO_BYTES) {
      showToast('Image exceeds 5MB limit!', 'error')
      return
    }

    setUploadingPhoto(true)
    const previewUrl = URL.createObjectURL(file)
    try {
      const rawResult: unknown = await uploadAvatarClient(file)
      const resolvedUrl = extractPhotoUrl(rawResult) ?? previewUrl

      setAvatarSrc(resolvedUrl)
      onPhotoUpdated?.(resolvedUrl)
      showToast('Profile photo updated!', 'success')
      router.refresh()
    } catch (err) {
      URL.revokeObjectURL(previewUrl)
      const message =
        err instanceof Error ? err.message : 'Failed to upload photo!'
      showToast(message, 'error')
    } finally {
      setUploadingPhoto(false)
    }
  }

  const fullName =
    [user.first_name, user.last_name].filter(Boolean).join(' ') ||
    user.email ||
    'User'

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-border bg-card lg:flex">
      <div className="flex h-[70px] shrink-0 items-center border-b border-border px-4">
        <Link
          href={dashboardHref}
          className="flex min-w-0 items-center gap-2.5 transition-opacity hover:opacity-80"
        >
          <BrandLogo size={34} />
        </Link>
      </div>

      <nav
        aria-label="Sidebar navigation"
        onScroll={handleNavScroll}
        className={cn(
          'flex-1 overflow-y-auto px-2.5 py-2.5 transition-colors',
          '[scrollbar-width:thin] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full',
          isScrolling
            ? '[scrollbar-color:hsl(var(--border))_transparent] [&::-webkit-scrollbar-thumb]:bg-border'
            : '[scrollbar-color:transparent_transparent] [&::-webkit-scrollbar-thumb]:bg-transparent hover:[scrollbar-color:hsl(var(--border))_transparent] hover:[&::-webkit-scrollbar-thumb]:bg-border',
        )}
      >
        <ul className="space-y-1">
          {items.map((item) => (
            <NavLink
              key={item.href}
              item={item}
              pathname={pathname}
              hideBadge={item.href === analyticsHref && hintDismissed}
              unreadCount={item.isNotifications ? unreadCount : 0}
            />
          ))}
        </ul>
      </nav>

      <div
        ref={menuContainerRef}
        className="relative shrink-0 border-t border-border p-3"
      >
        {menuOpen && (
          <div
            role="menu"
            className="absolute bottom-full right-3 z-50 mb-2 w-44 overflow-hidden rounded-xl border border-border bg-card p-1 shadow-xl"
          >
            <button
              type="button"
              role="menuitem"
              onClick={handleLogout}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-bold transition hover:bg-danger-bg"
              style={{ color: 'var(--danger-fg)' }}
            >
              <LogOut size={16} className="shrink-0" />
              <span>Logout</span>
            </button>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 rounded-xl px-2 py-1.5">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <button
              type="button"
              onClick={handleAvatarClick}
              disabled={uploadingPhoto}
              aria-label="Click to add photo"
              title={
                uploadingPhoto
                  ? 'Uploading...'
                  : canUploadPhoto
                    ? 'Click to add or change profile photo'
                    : 'Subscribe to add or change profile photo'
              }
              className="group relative shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
            >
              <Avatar
                src={avatarSrc}
                fallback={getInitials(fullName)}
                size={36}
                className="h-9 w-9 ring-1 ring-border transition group-hover:opacity-90"
              />
            </button>

            {!hasPhoto ? (
              <button
                type="button"
                onClick={handleAvatarClick}
                disabled={uploadingPhoto}
                style={accentBadgeStyle}
                className="relative inline-flex items-center whitespace-nowrap rounded-sm px-2 py-1 text-[11px] font-semibold leading-none shadow-sm transition hover:opacity-90 disabled:opacity-60"
              >
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: 'var(--brand-accent)' }}
                  className="absolute -left-[3px] top-1/2 h-1.5 w-1.5 -translate-y-1/2 rotate-45"
                />
                {uploadingPhoto ? 'Uploading...' : 'Click to add photo'}
              </button>
            ) : (
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold leading-tight text-foreground">
                  {uploadingPhoto ? 'Uploading...' : fullName}
                </p>
                {user.email && (
                  <p className="mt-0.5 truncate text-xs leading-tight text-muted-foreground">
                    {user.email}
                  </p>
                )}
              </div>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label="Account options"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border text-foreground transition hover:bg-muted"
          >
            <MoreVertical size={17} />
          </button>
        </div>
      </div>
    </aside>
  )
})

const NavLink = memo(function NavLink({
  item,
  pathname,
  hideBadge,
  unreadCount = 0,
}: {
  item: NavItem
  pathname: string
  hideBadge: boolean
  unreadCount?: number
}) {
  const active =
    pathname === item.href || pathname.startsWith(item.href + '/')
  const Icon = item.icon

  return (
    <li>
      <Link
        href={item.href}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'flex items-center gap-4 rounded-xl px-3.5 py-2.5 text-[18px] tracking-[-0.01em] transition',
          active
            ? 'nav-active bg-muted/70 font-bold text-foreground'
            : 'font-semibold text-foreground hover:bg-muted/60',
        )}
      >
        <span className="relative flex shrink-0 items-center justify-center">
          <Icon
            size={21}
            strokeWidth={active ? 2.4 : 2.0}
            className={cn(
              'shrink-0',
              active ? 'text-brand-accent' : 'text-foreground',
            )}
          />
          {item.isNotifications && unreadCount > 0 && (
            <span
              className="absolute -right-2 -top-1.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-bold leading-none tabular-nums text-white"
              style={{
                backgroundColor: 'var(--brand-accent)',
                boxShadow: '0 0 0 1.5px hsl(var(--background))',
              }}
            >
              {unreadCount > 20 ? '20+' : unreadCount}
            </span>
          )}
        </span>

        <span className="truncate">{item.label}</span>

        {item.isDiscount && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-sm bg-brand-accent px-2 py-0.5 text-[13px] leading-none tracking-wider text-white shadow-sm">
            <AlarmClock size={13} strokeWidth={2.2} className="shrink-0" />
            <span>Offer</span>
          </span>
        )}

        {item.isNew && !hideBadge && (
          <span className="ml-auto shrink-0 rounded-sm bg-brand-accent px-2 py-0.5 text-[13px] leading-none tracking-wider text-white shadow-sm">
            New
          </span>
        )}
      </Link>
    </li>
  )
})