// src/app/(learner)/learner/analytics/learner-analytics-view.tsx
'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Download,
  BookOpen,
  HelpCircle,
  Calendar,
  Rocket,
} from 'lucide-react'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { useToast } from '@/components/ui/toast-provider'
import { PremiumGate } from '@/components/premium-gate'
import { KpiCard } from './components/kpi-card'
import { TrendCard } from './components/trend-card'
import { ActivityHeatmap } from './components/activity-heatmap'
import { WeeklyActivityChart } from './components/weekly-activity-chart'
import { RecommendationsPanel } from './components/recommendations-panel'
import { DateFilterBar } from './components/date-filter-bar'
import type {
  AccessReason,
  LearnerAccessState,
  LearnerAnalyticsData,
} from '@/lib/learner-analytics.server'

export const dynamic = 'force-dynamic'
export const revalidate = 0

function exportCsv(data: LearnerAnalyticsData) {
  const lines: string[][] = [
    ['Metric', 'Value'],
    ['Period', `${data.from} to ${data.to}`],
    ['Homework submitted', String(data.homework.submitted)],
    ['Homework graded', String(data.homework.graded)],
    ['Homework average', data.homework.average != null ? String(data.homework.average) : '—'],
    ['Homework highest', data.homework.highest != null ? String(data.homework.highest) : '—'],
    ['Homework lowest', data.homework.lowest != null ? String(data.homework.lowest) : '—'],
    ['Quizzes attempted', String(data.quizzes.attempted)],
    ['Quiz average', data.quizzes.average != null ? String(data.quizzes.average) : '—'],
    ['Quiz highest', data.quizzes.highest != null ? String(data.quizzes.highest) : '—'],
    ['Quiz lowest', data.quizzes.lowest != null ? String(data.quizzes.lowest) : '—'],
    ['Active days', String(data.activity.active_days)],
    [],
    ['Daily activity'],
    ['Date', 'Count'],
    ...data.activity.daily_counts.map((d) => [d.date, String(d.count)]),
    [],
    ['Homework trend'],
    ['Date', 'Grade'],
    ...data.trends.homework.map((p) => [p.date, String(p.value)]),
    [],
    ['Quiz trend'],
    ['Date', 'Score'],
    ...data.trends.quizzes.map((p) => [p.date, String(p.value)]),
  ]
  const csv = lines
    .map((row) =>
      row
        .map((c) => {
          const s = String(c ?? '')
          return s.includes(',') || s.includes('"') ? `"${s.replace(/"/g, '""')}"` : s
        })
        .join(','),
    )
    .join('\n')
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `analytics_${data.from}_${data.to}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

function gateReason(reason: AccessReason): 'trial' | 'trial_expired' | 'no_plan' {
  if (reason === 'trial') return 'trial'
  if (reason === 'trial_expired') return 'trial_expired'
  return 'no_plan'
}

function badgeFor(state: LearnerAccessState): { label: string; tone: 'success' | 'info' | 'warning' } {
  if (state.reason === 'ok') return { label: 'Subscribed', tone: 'success' }
  if (state.reason === 'trial') return { label: 'Your on free trial', tone: 'info' }
  if (state.reason === 'trial_expired') return { label: 'Trial ended', tone: 'warning' }
  return { label: 'No plan', tone: 'warning' }
}

export function LearnerAnalyticsView({
  data,
  access,
  fetching = false,
}: {
  data: LearnerAnalyticsData | null
  access: LearnerAccessState
  fetching?: boolean
}) {
  const router = useRouter()
  const { showToast } = useToast()
  const [busy, setBusy] = useState(false)

  const isSubscribed = access.reason === 'ok'

  const scopedData = useMemo(() => {
    if (!data) return null
    const inRange = (iso: string) => {
      const day = iso.slice(0, 10)
      return (!data.from || day >= data.from) && (!data.to || day <= data.to)
    }

    const dailyCounts = data.activity.daily_counts.filter((d) => inRange(d.date))
    const weeklyCounts = data.activity.weekly_counts.filter((w) => inRange(w.week))
    const homeworkTrend = data.trends.homework.filter((p) => inRange(p.date))
    const quizTrend = data.trends.quizzes.filter((p) => inRange(p.date))

    return {
      ...data,
      activity: {
        ...data.activity,
        daily_counts: dailyCounts,
        weekly_counts: weeklyCounts,
      },
      trends: {
        homework: homeworkTrend,
        quizzes: quizTrend,
      },
    }
  }, [data])

  if (!isSubscribed || !scopedData) {
    return (
      <>
        <PageHeader title="Analytics" fallbackHref="/learner/dashboard" />
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
          <PremiumGate
            open
            context="analytics"
            reason={gateReason(access.reason)}
            onDismiss={() => router.push('/learner/dashboard')}
          />
        </div>
      </>
    )
  }

  const safeData = scopedData
  const badge = badgeFor(access)

  const totalActivities = safeData.activity.daily_counts.reduce(
    (sum, d) => sum + d.count,
    0,
  )

  const handleExport = () => {
    if (busy) return
    setBusy(true)
    try {
      exportCsv(safeData)
      showToast('Analytics exported as CSV.', 'success', {
        title: 'Download ready',
      })
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to export analytics.',
        'error',
        { title: 'Export failed' },
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Analytics"
        fallbackHref="/learner/dashboard"
        action={
          <Button
            variant="ghost"
            onClick={handleExport}
            disabled={busy}
            aria-label="Export analytics as CSV"
            className="h-9 w-9 p-0 sm:w-auto sm:gap-1.5 sm:px-3"
          >
            <Download size={14} />
            <span className="hidden sm:inline">Export</span>
          </Button>
        }
      />

      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <Card className="overflow-hidden transition-shadow hover:shadow-md">
          <div className="flex flex-row items-center justify-between gap-2 p-3.5 sm:gap-3 sm:p-5">
            <div className="flex min-w-0 flex-1 flex-nowrap items-center gap-1.5 text-xs text-muted-foreground sm:gap-2">
              <Badge tone="default" className="min-w-0 max-w-full overflow-hidden">
                <span className="inline-flex min-w-0 items-center gap-1 truncate whitespace-nowrap sm:gap-1.5">
                  <Calendar size={12} className="shrink-0" />
                  <span className="truncate">{safeData.from}</span>
                  <span className="shrink-0 text-muted-foreground/60">→</span>
                  <span className="truncate">{safeData.to}</span>
                </span>
              </Badge>
              <Badge tone={badge.tone} title="Current subscription status" className="shrink-0">
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  {isSubscribed && <Rocket size={12} className="shrink-0" />}
                  <span>{badge.label}</span>
                </span>
              </Badge>
            </div>
          </div>
        </Card>

        <DateFilterBar busy={fetching} />

        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <Link href="/learner/homework" className="block transition hover:-translate-y-0.5">
            <KpiCard
              label="Homework done"
              value={String(safeData.homework.submitted)}
              hint={
                safeData.homework.graded > 0
                  ? `${safeData.homework.graded} graded`
                  : 'Not graded yet'
              }
              tone="default"
            />
          </Link>
          <Link href="/learner/homework" className="block transition hover:-translate-y-0.5">
            <KpiCard
              label="Homework average"
              value={
                safeData.homework.average != null
                  ? `${safeData.homework.average.toFixed(1)}%`
                  : '—'
              }
              hint={
                safeData.homework.highest != null
                  ? `Best ${safeData.homework.highest.toFixed(0)}%`
                  : undefined
              }
              tone="success"
            />
          </Link>
          <Link href="/learner/quizzes" className="block transition hover:-translate-y-0.5">
            <KpiCard
              label="Quiz attempts"
              value={String(safeData.quizzes.attempted)}
              hint={
                safeData.quizzes.average != null
                  ? `Avg ${safeData.quizzes.average.toFixed(1)}%`
                  : 'No attempts yet'
              }
              tone="default"
            />
          </Link>
          <Link href="/learner/quizzes" className="block transition hover:-translate-y-0.5">
            <KpiCard
              label="Quiz average"
              value={
                safeData.quizzes.average != null
                  ? `${safeData.quizzes.average.toFixed(1)}%`
                  : '—'
              }
              hint={
                safeData.quizzes.highest != null
                  ? `Best ${safeData.quizzes.highest.toFixed(0)}%`
                  : undefined
              }
              tone="success"
            />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <Link href="/learner/homework" className="block transition hover:-translate-y-0.5">
            <KpiCard
              label="Homework best"
              value={
                safeData.homework.highest != null
                  ? `${safeData.homework.highest.toFixed(0)}%`
                  : '—'
              }
              hint={
                safeData.homework.lowest != null
                  ? `Lowest ${safeData.homework.lowest.toFixed(0)}%`
                  : undefined
              }
              tone="success"
              hintTone="danger"
            />
          </Link>
          <Link href="/learner/quizzes" className="block transition hover:-translate-y-0.5">
            <KpiCard
              label="Quiz best"
              value={
                safeData.quizzes.highest != null
                  ? `${safeData.quizzes.highest.toFixed(0)}%`
                  : '—'
              }
              hint={
                safeData.quizzes.lowest != null
                  ? `Lowest ${safeData.quizzes.lowest.toFixed(0)}%`
                  : undefined
              }
              tone="info"
              hintTone="danger"
            />
          </Link>
          <KpiCard
            label="Active days"
            value={String(safeData.activity.active_days)}
            hint={`${safeData.from} → ${safeData.to}`}
            tone="default"
          />
          <KpiCard
            label="Total activities"
            value={String(totalActivities)}
            hint="In selected period"
            tone="info"
            hintTone="default"
          />
        </div>

        <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
          <TrendCard
            icon={BookOpen}
            title="Homework grades over time"
            emptyTitle="No graded homework yet"
            emptyDescription="Grades appear once your teacher reviews your work."
            points={safeData.trends.homework}
            color="primary"
          />
          <TrendCard
            icon={HelpCircle}
            title="Quiz scores over time"
            emptyTitle="No completed quizzes yet"
            emptyDescription="Scores appear after you finish a quiz."
            points={safeData.trends.quizzes}
            color="accent"
          />
        </div>

        <WeeklyActivityChart points={safeData.activity.weekly_counts} />

        <ActivityHeatmap
          grid={safeData.activity.heatmap}
          max={safeData.activity.heatmap_max}
          activeDays={safeData.activity.active_days}
        />

        <RecommendationsPanel recommendations={safeData.recommendations} />
      </div>
    </>
  )
}