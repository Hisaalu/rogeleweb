'use client'

import Link from 'next/link'
import { AlertTriangle, CreditCard, DollarSign, Users } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import type { AdminOverview } from '@/types/admin'
import type { AnalyticsData } from '../analytics-view'

const currencyFormatter = new Intl.NumberFormat('en-UG', {
  style: 'currency',
  currency: 'UGX',
  currencyDisplay: 'code',
  maximumFractionDigits: 0,
})

export function PlatformKpiCards({
  overview,
  data,
}: {
  overview: AdminOverview | null
  data: AnalyticsData
}) {
  const totalUsers = overview?.total_users ?? 0
  const byRole = overview?.users_by_role ?? {}
  const learners = (byRole.learner ?? 0) + (byRole.external ?? 0)
  const teachers = byRole.teacher ?? 0
  const admins = byRole.admin ?? 0
  const newUsers = overview?.new_users_last_30_days ?? 0

  const activeSubs = overview?.active_subscriptions ?? 0
  const activeTrials = overview?.active_trials ?? 0
  const revenueRange = data.revenue?.total ?? 0
  const paymentCount = data.revenue?.total_count ?? overview?.total_payments ?? 0

  const atRisk = data.atRisk?.summary.at_risk ?? 0
  const watch = data.atRisk?.summary.watch ?? 0
  const healthy = data.atRisk?.summary.healthy ?? 0

  const tiles = [
    {
      icon: Users,
      label: 'Users',
      value: String(totalUsers),
      hint: `${learners} learners · ${teachers} teachers · ${admins} admins (+${newUsers} 30d)`,
      href: '/admin/users',
      tone: 'bg-brand-primary/10 text-brand-primary',
    },
    {
      icon: DollarSign,
      label: 'Revenue (range)',
      value: currencyFormatter.format(revenueRange),
      hint: `${paymentCount} completed payment${paymentCount === 1 ? '' : 's'}`,
      href: '/admin/payments',
      tone: 'bg-success-bg text-success-fg',
    },
    {
      icon: CreditCard,
      label: 'Subscriptions',
      value: String(activeSubs),
      hint: `${activeTrials} active trial${activeTrials === 1 ? '' : 's'}`,
      href: '/admin/subscriptions',
      tone: 'bg-brand-accent/10 text-brand-accent',
    },
    {
      icon: AlertTriangle,
      label: 'Risk flags',
      value: String(atRisk + watch),
      hint: `${atRisk} at risk · ${watch} watch · ${healthy} healthy`,
      href: '/admin/analytics?tab=risk',
      tone: atRisk > 0 ? 'bg-danger-bg text-danger-fg' : 'bg-success-bg text-success-fg',
    },
  ]

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {tiles.map(({ icon: Icon, label, value, hint, href, tone }) => (
        <Link
          key={label}
          href={href}
          className="block min-w-0 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
        >
          <Card className="h-full transition-shadow hover:shadow-md">
            <CardContent className="p-3.5 sm:p-5">
              <div className="flex items-center gap-2">
                <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md sm:h-8 sm:w-8 ${tone}`}>
                  <Icon size={15} aria-hidden />
                </div>
                <p className="truncate text-[11px] font-medium text-muted-foreground sm:text-xs">
                  {label}
                </p>
              </div>
              <p className="mt-2.5 truncate text-lg font-bold tabular-nums sm:mt-3 sm:text-2xl">
                {value}
              </p>
              <p className="mt-1 truncate text-[11px] text-muted-foreground sm:text-xs">
                {hint}
              </p>
            </CardContent>
          </Card>
        </Link>
      ))}
    </div>
  )
}