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
    'group flex h-full flex-col justify-between rounded-2xl p-5 transition-all duration-200 sm:p-6'

  const stateClasses = locked
    ? 'cursor-not-allowed opacity-80'
    : 'hover:-translate-y-1 hover:shadow-xl'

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
    <div>
      <div className="mb-4 opacity-90">{icon}</div>
      <h3 className="mb-1.5 text-base font-bold">{title}</h3>
      <p className={cn('text-sm', locked ? 'opacity-70' : 'opacity-90')}>
        {description}
      </p>
      {locked && (
        <span className="mt-4 inline-flex items-center rounded-full bg-black/10 px-3 py-1 text-xs font-semibold dark:bg-white/10">
          Locked
        </span>
      )}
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