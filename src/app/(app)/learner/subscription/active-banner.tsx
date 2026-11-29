'use client'

import { memo } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Subscription, SubscriptionPlan } from '@/types/subscription'

function formatDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

function tierForPlan(plan: SubscriptionPlan): 'monthly' | 'termly' | 'yearly' {
  const lower = plan.name.toLowerCase()
  if (lower === 'monthly' || lower === 'termly' || lower === 'yearly') {
    return lower
  }
  if (plan.duration_days <= 31) return 'monthly'
  if (plan.duration_days <= 100) return 'termly'
  return 'yearly'
}

function matchesSubscriptionPlan(
  plan: SubscriptionPlan,
  planType: string | null | undefined,
): boolean {
  if (!planType) return false
  const normalized = planType.toLowerCase()
  return (
    String(plan.id) === planType ||
    plan.name.toLowerCase() === normalized ||
    tierForPlan(plan) === normalized
  )
}

export const ActiveBanner = memo(function ActiveBanner({
  subscription,
  plans,
  onUpgrade,
}: {
  subscription: Subscription
  plans: SubscriptionPlan[]
  onUpgrade?: (plan: SubscriptionPlan) => void
}) {
  const currentIndex = plans.findIndex((p) =>
    matchesSubscriptionPlan(p, subscription.plan_type),
  )
  const currentPlan = currentIndex >= 0 ? plans[currentIndex] : undefined
  const planName = currentPlan?.name ?? subscription.plan_type ?? 'Subscription'
  const nextPlan = currentIndex >= 0 ? plans[currentIndex + 1] : undefined

  return (
    <div
      className="flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 sm:px-4 sm:py-3"
      style={{
        backgroundColor: 'var(--success-bg)',
        borderColor: 'var(--success-border)',
      }}
    >
      <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
        <CheckCircle2
          size={18}
          className="shrink-0"
          style={{ color: 'var(--success-border)' }}
        />
        <div className="min-w-0">
          <p
            className="truncate text-sm font-semibold leading-tight"
            style={{ color: 'var(--success-fg)' }}
          >
            {planName} Plan
          </p>
          <p
            className="truncate text-xs opacity-90"
            style={{ color: 'var(--success-fg)' }}
          >
            Valid until {formatDate(subscription.end_date)}
          </p>
        </div>
      </div>

      {nextPlan && onUpgrade && (
        <Button
          type="button"
          size="sm"
          variant="primary"
          className="h-8 shrink-0 px-3 text-xs"
          onClick={() => onUpgrade(nextPlan)}
        >
          Upgrade to {nextPlan.name}
        </Button>
      )}
    </div>
  )
})