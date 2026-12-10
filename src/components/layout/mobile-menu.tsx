'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  X,
  LayoutDashboard,
  BookOpen,
  BookmarkCheck,
  ClipboardList,
  HelpCircle,
  Rocket,
  User,
  Users,
  BarChart3,
  Settings,
  Sun,
  Moon,
  AlarmClock,
  type LucideIcon,
} from 'lucide-react'
import { getInitials, cn } from '@/lib/utils'
import { uploadAvatarClient } from '@/lib/profile.client'
import { Avatar } from '@/components/ui/avatar'
import { useToast } from '@/components/ui/toast-provider'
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
}

const TEACHER_NAV: NavItem[] = [
  { label: 'Dashboard', href: '/teacher/dashboard', icon: LayoutDashboard },
  { label: 'Students', href: '/teacher/students', icon: Users },
  { label: 'Analytics', href: '/teacher/analytics', icon: BarChart3, isNew: true },
  { label: 'Lessons', href: '/teacher/lessons', icon: BookOpen },
  { label: 'Quizzes', href: '/teacher/quizzes', icon: HelpCircle },
  { label: 'Homework', href: '/teacher/homework', icon: ClipboardList },
]

const LEARNER_NAV: NavItem[] = [
  { label: 'Dashboard', href: '/learner/dashboard', icon: LayoutDashboard },
  { label: 'Premium', href: '/learner/subscription', icon: Rocket, isDiscount: true },
  { label: 'Analytics', href: '/learner/analytics', icon: BarChart3, isNew: true },
  { label: 'Lessons', href: '/learner/lessons', icon: BookOpen },
  { label: 'Quizzes', href: '/learner/quizzes', icon: HelpCircle },
  { label: 'Homework', href: '/learner/homework', icon: ClipboardList },
  { label: 'Library', href: '/learner/bookmarks', icon: BookmarkCheck },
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

export function MobileMenu({
  user,
  open,
  onClose,
  hasActiveSubscription = false,
  subscriptionHref = '/learner/subscription',
  onPhotoUpdated,
}: {
  user: SessionUser
  open: boolean
  onClose: () => void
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
  const profileHref =
    user.role === 'teacher' ? '/teacher/profile' : '/learner/profile'
  const settingsHref =
    user.role === 'teacher' ? '/teacher/settings' : '/learner/settings'
  const helpCenterHref =
    user.role === 'teacher' ? '/teacher/contact' : '/learner/contact'

  const utilityItems: NavItem[] = [
    { label: 'Profile', href: profileHref, icon: User },
    { label: 'Settings and privacy', href: settingsHref, icon: Settings },
    { label: 'Help Center', href: helpCenterHref, icon: HelpCircle },
  ]

  const hintRole = toHintRole(user.role)
  const [hintDismissed, setHintDismissed] = useState(true)
  const [isDark, setIsDark] = useState(false)
  const [isScrolled, setIsScrolled] = useState(false)
  const [avatarSrc, setAvatarSrc] = useState<string | null | undefined>(
    user.profile_photo,
  )
  const [uploadingPhoto, setUploadingPhoto] = useState(false)

  const closeRef = useRef<HTMLButtonElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    setAvatarSrc(user.profile_photo)
  }, [user.profile_photo, user.id])

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains('dark'))
  }, [open])

  useEffect(() => {
    if (!hintRole) return
    setHintDismissed(isAnalyticsHintDismissed(hintRole))
  }, [open, hintRole])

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
    if (!open) {
      setVisible(false)
      setIsScrolled(false)
      return
    }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    requestAnimationFrame(() => setVisible(true))
    closeRef.current?.focus()

    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      document.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  function handleToggleTheme() {
    const nextDark = !isDark
    setIsDark(nextDark)
    document.documentElement.classList.toggle('dark', nextDark)
    try {
      localStorage.setItem('theme', nextDark ? 'dark' : 'light')
    } catch {
      // Ignore storage errors
    }
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' })
    router.replace('/login')
    router.refresh()
  }

  const canUploadPhoto = user.role === 'teacher' || hasActiveSubscription
  const hasPhoto = Boolean(avatarSrc && avatarSrc.trim())

  function handleAvatarClick() {
    if (uploadingPhoto) return
    if (!canUploadPhoto) {
      showToast('Pay to add or change your photo.', 'info', {
        title: 'Subscription required!',
      })
      onClose()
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
      onClose()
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
    [user.first_name, user.last_name].filter(Boolean).join(' ') || user.email
  const roleLabel =
    user.role === 'teacher' ? 'Teacher Account' : 'Student Account'

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[60] lg:hidden">
      <style>{`
        .mobile-drawer-scroll {
          scrollbar-width: none;
          -ms-overflow-style: none;
        }
        .mobile-drawer-scroll::-webkit-scrollbar {
          display: none;
        }
      `}</style>

      <div
        className={cn(
          'absolute inset-0 bg-black/45 transition-opacity duration-200',
          visible ? 'opacity-100' : 'opacity-0',
        )}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Navigation menu"
        className={cn(
          'mobile-drawer-scroll absolute inset-y-0 left-0 flex w-[82%] max-w-[340px] flex-col overflow-hidden border-r border-border bg-card shadow-2xl transition-transform duration-300 ease-out',
          visible ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div
          className={cn(
            'shrink-0 transition-colors duration-200',
            isScrolled
              ? 'mx-5 border-b border-border'
              : 'mx-5 border-b border-transparent',
          )}
        >
          <div className="px-0 pb-4 pt-5">
            <div className="flex items-start justify-between gap-3">
              <div className="inline-flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAvatarClick}
                  disabled={uploadingPhoto}
                  aria-label="Tap to add photo"
                  title={canUploadPhoto ? 'Tap to add photo' : 'Subscribe to add photo'}
                  className="group relative rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                >
                  <Avatar
                    src={avatarSrc}
                    fallback={getInitials(fullName)}
                    size={48}
                    className="h-12 w-12 shrink-0 ring-1 ring-border transition group-hover:opacity-90"
                  />
                </button>

                {!hasPhoto && (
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
                    {uploadingPhoto ? 'Uploading...' : 'Tap to add your photo'}
                  </button>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
              </div>

              <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                aria-label="Close menu"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-border text-foreground transition hover:bg-muted"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-3 min-w-0">
              <p className="truncate text-[18px] font-bold leading-tight text-foreground">
                {fullName}
              </p>
              {user.email && (
                <p className="mt-0.5 truncate text-sm text-muted-foreground">
                  {user.email}
                </p>
              )}
              <p className="mt-2.5 text-sm text-muted-foreground">
                <span className="text-foreground">{roleLabel}</span>
              </p>
            </div>
          </div>
        </div>

        <nav
          onScroll={(e) => setIsScrolled(e.currentTarget.scrollTop > 0)}
          className="mobile-drawer-scroll min-h-0 flex-1 overflow-y-auto px-2 py-2"
        >
          <ul className="space-y-1">
            {items.map((item) => {
              const active =
                pathname === item.href || pathname.startsWith(item.href + '/')
              const Icon = item.icon
              const hideBadge =
                item.href === analyticsHref && hintDismissed
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onClose}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex items-center gap-5 rounded-xl px-4 py-3 text-[19px] font-bold tracking-[-0.01em] transition',
                      active
                        ? 'nav-active bg-muted/70 text-foreground'
                        : 'text-foreground hover:bg-muted/60',
                    )}
                  >
                    <Icon
                      size={22}
                      strokeWidth={2.1}
                      className={cn(
                        'shrink-0',
                        active ? 'text-brand-accent' : 'text-foreground',
                      )}
                    />
                    <span className="truncate">{item.label}</span>
                    {item.isDiscount && (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-sm bg-brand-accent px-2 py-0.5 text-[15px] leading-none tracking-wider text-white shadow-sm">
                        <AlarmClock size={14} strokeWidth={2.2} className="shrink-0" />
                        <span>Offer</span>
                      </span>
                    )}
                    {item.isNew && !hideBadge && (
                      <span className="ml-auto shrink-0 rounded-sm bg-brand-accent px-2 py-0.5 text-[15px] leading-none tracking-wider text-white shadow-sm">
                        New
                      </span>
                    )}
                  </Link>
                </li>
              )
            })}
          </ul>

          <div className="mt-3 border-t border-border pt-3">
            <ul className="space-y-0.5">
              {utilityItems.map((item) => {
                const active =
                  pathname === item.href || pathname.startsWith(item.href + '/')
                const Icon = item.icon
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onClose}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'flex items-center gap-4 rounded-xl px-4 py-2 text-[16px] font-medium transition',
                        active
                          ? 'nav-active bg-muted/70 text-foreground'
                          : 'text-foreground hover:bg-muted/60',
                      )}
                    >
                      <Icon
                        size={19}
                        strokeWidth={1.9}
                        className={cn(
                          'shrink-0',
                          active ? 'text-brand-accent' : 'text-foreground',
                        )}
                      />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        </nav>

        <div className="shrink-0 px-5 py-3">
          <button
            type="button"
            onClick={handleToggleTheme}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            aria-pressed={isDark}
            className="flex h-9 w-9 items-center justify-center rounded-full text-foreground transition hover:bg-muted/60"
          >
            {isDark ? (
              <Moon size={22} strokeWidth={2.1} />
            ) : (
              <Sun size={22} strokeWidth={2.1} />
            )}
          </button>
        </div>
      </aside>
    </div>
  )
}