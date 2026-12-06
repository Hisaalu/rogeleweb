'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function NavCard({
  href,
  icon,
  title,
  description,
  locked = false,
  variant = 'filled',
}: {
  href: string
  icon: ReactNode
  title: string
  description: string
  locked?: boolean
  variant?: 'filled' | 'outline'
}) {
  const baseClasses =
    'group flex h-full flex-col justify-between rounded-sm p-3.5 transition-all duration-200 sm:p-4'

  const stateClasses = locked
    ? 'cursor-not-allowed opacity-80'
    : 'hover:-translate-y-0.5 hover:shadow-md'

  const surfaceStyle: React.CSSProperties = locked
    ? {
        backgroundColor: 'hsl(var(--muted))',
        color: 'hsl(var(--muted-foreground))',
      }
    : variant === 'outline'
      ? {
          backgroundColor: 'hsl(var(--card))',
          border: '1px solid hsl(var(--border))',
          color: 'hsl(var(--foreground))',
        }
      : {
          backgroundColor: 'var(--brand-primary)',
          color: 'white',
        }

  const content = (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 shrink-0 opacity-90">{icon}</div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <h3 className="truncate text-sm font-bold sm:text-base">{title}</h3>
          {locked && (
            <span className="inline-flex shrink-0 items-center rounded-sm bg-black/10 px-2 py-0.5 text-[11px] font-semibold dark:bg-white/10">
              Locked
            </span>
          )}
        </div>
        <p
          className={cn(
            'mt-0.5 text-xs sm:text-sm',
            locked ? 'opacity-70' : 'opacity-85',
          )}
        >
          {description}
        </p>
      </div>
    </div>
  )

  if (locked) {
    return (
      <div className={cn(baseClasses, stateClasses)} style={surfaceStyle}>
        {content}
      </div>
    )
  }

  return (
    <Link href={href} className={cn(baseClasses, stateClasses)} style={surfaceStyle}>
      {content}
    </Link>
  )
}