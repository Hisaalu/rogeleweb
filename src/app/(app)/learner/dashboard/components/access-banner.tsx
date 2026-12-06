'use client'

import Link from 'next/link'
import { CheckCircle2, Clock, AlertCircle, Crown } from 'lucide-react'

type Variant = 'active' | 'trial' | 'expired'

const CONFIG = {
  active: {
    bg: 'var(--success-bg)',
    border: 'var(--success-border)',
    fg: 'var(--success-fg)',
    accent: 'var(--success-accent)',
    icon: CheckCircle2,
    iconColor: 'var(--success-border)',
    buttonBg: 'var(--success-border)',
  },
  trial: {
    bg: 'var(--warning-bg)',
    border: 'var(--warning-border)',
    fg: 'var(--warning-fg)',
    accent: 'var(--warning-accent)',
    icon: Clock,
    iconColor: 'var(--warning-border)',
    buttonBg: 'var(--brand-accent)',
  },
  expired: {
    bg: 'var(--danger-bg)',
    border: 'var(--danger-border)',
    fg: 'var(--danger-fg)',
    accent: 'var(--danger-accent)',
    icon: AlertCircle,
    iconColor: 'var(--danger-border)',
    buttonBg: 'var(--brand-accent)',
  },
} as const

export function AccessBanner({
  variant,
  title,
  description,
  endDate,
  actionLabel,
  actionHref,
  showCrown,
}: {
  variant: Variant
  title: string
  description: string
  endDate?: string | null
  actionLabel?: string
  actionHref?: string
  showCrown?: boolean
  isPro?: boolean
}) {
  const c = CONFIG[variant]
  const Icon = c.icon

  return (
    <div
      className="flex flex-wrap items-center gap-3 rounded-sm border border-border border-l-4 px-3.5 py-2.5 sm:px-4 sm:py-3"
      style={{ backgroundColor: c.bg, borderLeftColor: c.border }}
    >
      <div
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
        style={{ backgroundColor: c.iconColor }}
      >
        <Icon size={17} className="text-white" />
      </div>

      <div className="min-w-[200px] flex-1 leading-snug">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <p className="text-sm font-semibold" style={{ color: c.fg }}>
            {title}
          </p>
          {endDate && (
            <span className="text-xs" style={{ color: c.accent }}>
              • Up to{' '}
              {new Date(endDate).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })}
            </span>
          )}
        </div>
        <p className="text-xs sm:text-sm" style={{ color: c.accent }}>
          {description}
        </p>
      </div>

      {actionHref && actionLabel && (
        <Link
          href={actionHref}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-sm px-3.5 py-1.5 text-xs font-semibold text-white transition hover:opacity-90 sm:text-sm"
          style={{ backgroundColor: c.buttonBg }}
        >
          {showCrown && <Crown size={13} className="shrink-0" />}
          {actionLabel}
        </Link>
      )}
    </div>
  )
}