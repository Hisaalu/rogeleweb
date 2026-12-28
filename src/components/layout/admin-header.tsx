'use client'

import { UserMenu } from '@/components/layout/user-menu'
import { NotificationBell } from '@/components/notifications/notification-bell'
import type { SessionUser } from '@/lib/auth'
import type { ReactNode } from 'react'

export function AdminHeader({
  user,
  contextChip,
}: {
  user: SessionUser
  onMenuClick?: () => void
  contextChip?: ReactNode
}) {
  const fullName =
    [user.first_name, user.last_name].filter(Boolean).join(' ') || user.email

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-background/80 px-3 backdrop-blur-xl supports-[backdrop-filter]:bg-background/60 sm:px-5 lg:px-8">
      <div className="min-w-0 flex-1" />

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
        {contextChip}
        <NotificationBell compact viewAllHref="/admin/notifications" />
        <UserMenu user={user} />
        <div className="hidden min-w-0 flex-col items-end pl-1 sm:flex">
          <span className="max-w-[12rem] truncate text-xs font-semibold text-foreground">
            {fullName}
          </span>
          <span className="max-w-[12rem] truncate text-[11px] capitalize text-muted-foreground">
            {user.role}
          </span>
        </div>
      </div>
    </header>
  )
}