import type { Metadata } from 'next'
import { Suspense } from 'react'
import { getSessionUser } from '@/lib/auth'
import {
  getMySubscriptionServer,
  listActivePlansServer,
  listMyPaymentsServer,
} from '@/lib/subscriptions.server'
import { PageSkeleton } from '@/components/ui/page-skeleton'
import { SubscriptionView } from './subscription-view'

export const metadata: Metadata = { title: 'Subscription' }

async function SubscriptionContent() {
  const [plans, subscription, payments] = await Promise.all([
    listActivePlansServer(),
    getMySubscriptionServer(),
    listMyPaymentsServer(),
  ])

  return (
    <SubscriptionView
      plans={plans}
      subscription={subscription}
      payments={payments}
    />
  )
}

export default async function LearnerSubscriptionPage() {
  const session = await getSessionUser()
  if (!session) return null

  return (
    <Suspense fallback={<PageSkeleton variant="subscription" />}>
      <SubscriptionContent />
    </Suspense>
  )
}