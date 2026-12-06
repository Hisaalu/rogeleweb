'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  BookOpen,
  HelpCircle,
  CreditCard,
  Calendar,
  Clock,
  ArrowUpRight,
  GraduationCap,
} from 'lucide-react'
import type { User } from '@/types/api'
import type {
  CalendarEvent,
  SubscriptionSummary,
  TrialStatus,
} from '@/types/dashboard'
import { AccessBanner } from './components/access-banner'
import { NavCard } from './components/nav-card'
import { EventCalendar } from './components/event-calendar'
import { EventFeed } from './components/event-feed'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

interface QuizSummaryItem {
  id: number | string
  title?: string
  class_name?: string | null
  start_date?: string | null
  end_date?: string | null
}

const accentIcon = { color: 'var(--brand-accent)' } as const
const primaryIcon = { color: 'var(--brand-primary)' } as const

export function LearnerDashboardView({
  profile,
  subscription,
  trial,
  events,
  quizzes,
}: {
  profile: User | null
  subscription: SubscriptionSummary | null
  trial: TrialStatus | null
  events: CalendarEvent[]
  quizzes: QuizSummaryItem[]
}) {
  const [selectedDate, setSelectedDate] = useState<string | null>(null)

  const firstName = profile?.first_name?.trim() || 'Learner'
  const className = profile?.class_name?.trim() || 'Unassigned'
  const today = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

  const hasActiveSubscription = subscription?.status === 'active'
  const isInTrial =
    !hasActiveSubscription && !!trial && trial.is_in_trial && trial.days_remaining > 0
  const hasAccess = hasActiveSubscription || isInTrial

  const trialProgress =
    trial && trial.total_days > 0
      ? Math.min(
          100,
          Math.max(0, ((trial.total_days - trial.days_remaining) / trial.total_days) * 100),
        )
      : 0

  const isYearly = subscription?.plan_type === 'yearly' || subscription?.plan_type === '3'

  let actionLabel = ''
  let showAction = false

  if (isInTrial || (!hasActiveSubscription && !isInTrial)) {
    actionLabel = 'Subscribe Now'
    showAction = true
  } else if (hasActiveSubscription && isYearly) {
    actionLabel = 'Completed'
    showAction = true
  }

  const now = new Date()
  const nextQuiz = quizzes
    ?.filter((q) => {
      const deadline = q.end_date || q.start_date
      return deadline && new Date(deadline) > now
    })
    .sort((a, b) => {
      const dateA = new Date((a.end_date || a.start_date) as string).getTime()
      const dateB = new Date((b.end_date || b.start_date) as string).getTime()
      return dateA - dateB
    })[0]

  let quizDescription = 'Test your knowledge'
  if (hasAccess && nextQuiz) {
    const deadlineDate = new Date((nextQuiz.end_date || nextQuiz.start_date) as string)
    const daysLeft = Math.ceil(
      (deadlineDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
    )
    const quizClassName = nextQuiz.class_name || className

    quizDescription =
      daysLeft === 1
        ? `Latest ${quizClassName} quiz is due tomorrow`
        : `Latest ${quizClassName} quiz is due in ${daysLeft} days`
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:space-y-7 sm:px-6 sm:py-8">
      <Card className="p-5 sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Welcome back,{' '}
              <span
                className="inline-block rounded-sm px-2.5 py-0.5"
                style={{
                  backgroundColor:
                    'color-mix(in srgb, var(--brand-primary) 10%, transparent)',
                  color: 'var(--brand-primary)',
                }}
              >
                {firstName}
              </span>
              !
            </h1>
            <p className="text-sm text-muted-foreground">
              Manage lessons, quizzes, homework, deadlines, and class activities.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start sm:flex-nowrap sm:shrink-0 sm:self-auto">
            <Card className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-muted-foreground sm:text-sm">
              <Calendar size={14} className="shrink-0" style={primaryIcon} />
              <span className="whitespace-nowrap">{today}</span>
            </Card>

            <div className="flex w-full items-center gap-2.5 sm:w-auto">
              <Card
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
                style={{
                  backgroundColor:
                    'color-mix(in srgb, var(--brand-primary) 10%, transparent)',
                  color: 'var(--brand-primary)',
                }}
              >
                <GraduationCap size={14} />
                <span>{className}</span>
              </Card>

              <Link href="/learner/profile">
                <Card className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-foreground transition hover:border-brand-accent hover:text-brand-accent sm:text-sm">
                  <span>Change class and photo</span>
                  <ArrowUpRight size={15} style={accentIcon} />
                </Card>
              </Link>
            </div>
          </div>
        </div>
      </Card>

      <section aria-labelledby="dashboard-overview-heading" className="space-y-4">
        <h2
          id="dashboard-overview-heading"
          className="text-base font-bold text-foreground sm:text-lg"
        >
          Overview
        </h2>

        {hasActiveSubscription && subscription && (
          <AccessBanner
            variant="active"
            title="Subscribed"
            description="You have full access to all learning resources and quizzes."
            endDate={subscription.end_date}
            actionLabel={showAction ? actionLabel : undefined}
            actionHref={showAction ? '/learner/subscription' : undefined}
            showCrown={isYearly}
            isPro={isYearly}
          />
        )}

        {isInTrial && trial && (
          <Card
            className="border-l-4 p-4 sm:p-5"
            style={{
              backgroundColor: 'var(--warning-bg)',
              borderLeftColor: 'var(--warning-border)',
            }}
          >
            <div className="flex flex-wrap items-center gap-4">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full sm:h-12 sm:w-12"
                style={{ backgroundColor: 'var(--warning-border)' }}
              >
                <Clock
                  size={20}
                  style={{ color: 'hsl(var(--primary-foreground))' }}
                />
              </div>
              <div className="flex-1">
                <p className="font-semibold" style={{ color: 'var(--warning-fg)' }}>
                  Free Trial: {trial.days_remaining} day
                  {trial.days_remaining === 1 ? '' : 's'} remaining
                </p>
                <p className="text-sm" style={{ color: 'var(--warning-accent)' }}>
                  You have {trial.days_remaining} days to explore all features.
                </p>
                {trial.end_date && (
                  <p className="mt-0.5 text-xs" style={{ color: 'var(--warning-accent)' }}>
                    Ends on{' '}
                    {new Date(trial.end_date).toLocaleDateString(undefined, {
                      month: 'long',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </p>
                )}
              </div>
              {showAction && (
                <Link href="/learner/subscription" className="shrink-0">
                  <Button variant="secondary">{actionLabel}</Button>
                </Link>
              )}
            </div>

            <div className="mt-4">
              <div
                className="mb-1 flex justify-between text-xs font-medium"
                style={{ color: 'var(--warning-fg)' }}
              >
                <span>{trial.days_remaining} days left</span>
                <span>{trial.total_days} total days</span>
              </div>
              <div
                className="h-2.5 w-full overflow-hidden rounded-full"
                style={{
                  backgroundColor:
                    'color-mix(in srgb, var(--warning-border) 22%, transparent)',
                }}
              >
                <div
                  className="h-full rounded-full transition-all duration-500 ease-out"
                  style={{
                    width: `${trialProgress}%`,
                    backgroundColor: 'var(--warning-border)',
                  }}
                />
              </div>
            </div>
          </Card>
        )}

        {!hasAccess && (
          <AccessBanner
            variant="expired"
            title="Trial or Subscription Ended"
            description="Subscribe to a plan to continue accessing lessons, quizzes, and full learning features."
            actionLabel="Subscribe Now"
            actionHref="/learner/subscription"
          />
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <NavCard
            href={hasAccess ? '/learner/lessons' : '#'}
            icon={<BookOpen size={26} />}
            title="Learning Materials"
            description={
              hasAccess
                ? 'Access all lessons and resources'
                : 'Subscribe to access lessons'
            }
            locked={!hasAccess}
            variant="outline"
          />
          <NavCard
            href={hasAccess ? '/learner/quizzes' : '#'}
            icon={<HelpCircle size={26} />}
            title="Practice Quizzes"
            description={!hasAccess ? 'Subscribe to access quizzes' : quizDescription}
            locked={!hasAccess}
            variant="outline"
          />
          <NavCard
            href="/learner/subscription"
            icon={<CreditCard size={24} />}
            title="Subscription"
            description={
              hasActiveSubscription
                ? 'Manage your subscription'
                : isInTrial
                  ? 'Upgrade to premium'
                  : 'Subscribe to continue'
            }
            variant="outline"
          />
        </div>
      </section>

      <section aria-labelledby="dashboard-calendar-heading" className="space-y-3">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h2
            id="dashboard-calendar-heading"
            className="flex items-center gap-2 text-base font-bold text-foreground sm:text-lg"
          >
            <Calendar size={18} style={primaryIcon} />
            <span>Institutional Calendar &amp; Events</span>
          </h2>
        </div>

        <Card className="grid grid-cols-1 gap-6 p-4 sm:p-6 lg:grid-cols-2">
          <EventCalendar
            events={events}
            selectedDate={selectedDate}
            onDaySelect={setSelectedDate}
          />
          <div className="lg:overflow-y-auto lg:pr-1">
            <EventFeed
              events={events}
              selectedDate={selectedDate}
              onClearFilter={() => setSelectedDate(null)}
            />
          </div>
        </Card>
      </section>
    </div>
  )
}