import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Suspense } from 'react'
import { getSessionUser } from '@/lib/auth'
import {
  getLearnerAnalyticsServer,
  getLearnerSubscriptionState,
} from '@/lib/learner-analytics.server'
import { PageSkeleton } from '@/components/ui/page-skeleton'
import { LearnerAnalyticsView } from './learner-analytics-view'

export const metadata: Metadata = { title: 'Analytics' }
export const dynamic = 'force-dynamic'

function defaultRange(days: number) {
  const to = new Date()
  const from = new Date(to.getTime() - days * 86400000)
  const fmt = (d: Date) => d.toISOString().slice(0, 10)
  return { from: fmt(from), to: fmt(to) }
}

async function AnalyticsContent({
  from,
  to,
}: {
  from: string
  to: string
}) {
  const access = await getLearnerSubscriptionState()
  const hasActiveSubscription = access.reason === 'ok'
  const data = hasActiveSubscription
    ? await getLearnerAnalyticsServer(from, to)
    : null

  return <LearnerAnalyticsView data={data} access={access} />
}

export default async function LearnerAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }> | { from?: string; to?: string }
}) {
  const session = await getSessionUser()
  if (!session) redirect('/login')

  const resolvedParams = await searchParams
  const range = defaultRange(30)
  const from = resolvedParams.from || range.from
  const to = resolvedParams.to || range.to

  return (
    <Suspense
      key={`${from}:${to}`}
      fallback={<PageSkeleton variant="analytics" />}
    >
      <AnalyticsContent from={from} to={to} />
    </Suspense>
  )
}