// src/app/(admin)/admin/analytics/analytics-view.tsx
'use client'

import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { PageHeader } from '@/components/layout/page-header'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { AdminOverview } from '@/types/admin'
import type {
  AtRiskData,
  EnrollmentTrend,
  HeatmapData,
  RetentionData,
  RevenueForecast,
  RevenueSeries,
  ScoreDistribution,
} from '@/lib/analytics.client'
import { PlatformKpiCards } from './components/platform-kpi-cards'
import { EnrollmentChart } from './components/enrollment-chart'
import { RevenueChart } from './components/revenue-chart'
import { ScoreDistributionChart } from './components/score-distribution-chart'
import { ActivityHeatmap } from './components/activity-heatmap'
import { RetentionTable } from './components/retention-table'
import { AtRiskTable } from './components/at-risk-table'
import { ForecastChart } from './components/forecast-chart'
import { DateFilterBar } from './components/date-filter-bar'

export interface AnalyticsData {
  enrollment: EnrollmentTrend | null
  revenue: RevenueSeries | null
  scores: ScoreDistribution | null
  heatmap: HeatmapData | null
  retention: RetentionData | null
  atRisk: AtRiskData | null
  forecast: RevenueForecast | null
}

const TAB_KEYS = ['overview', 'growth', 'revenue', 'content', 'engagement', 'risk'] as const
type TabKey = (typeof TAB_KEYS)[number]

const CONTENT_ITEMS = [
  { key: 'total_classes', label: 'Classes', href: '/admin/classes' },
  { key: 'total_subjects', label: 'Subjects', href: '/admin/subjects' },
  { key: 'total_lessons', label: 'Lessons', href: '/admin/lessons' },
  { key: 'total_quizzes', label: 'Quizzes', href: '/admin/quizzes' },
  { key: 'total_homework', label: 'Homework', href: '/admin/homework' },
] as const

function AllTimeChip() {
  return (
    <Badge tone="default" aria-label="Not affected by date filter">
      All-time
    </Badge>
  )
}

export function AnalyticsView({
  data,
  overview,
  fetching,
}: {
  data: AnalyticsData
  overview: AdminOverview | null
  rangeLabel?: string
  fetching: boolean
}) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const rawTab = searchParams.get('tab') ?? 'overview'
  const tab: TabKey = (TAB_KEYS as readonly string[]).includes(rawTab)
    ? (rawTab as TabKey)
    : 'overview'

  function setTab(next: string) {
    const params = new URLSearchParams(searchParams.toString())
    if (next === 'overview') params.delete('tab')
    else params.set('tab', next)
    const qs = params.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }

  if (!data) {
    return (
      <>
        <PageHeader title="Analytics" fallbackHref="/admin" />
        <div className="rounded-sm border border-danger-border/40 bg-danger-bg px-4 py-3 text-sm text-danger-fg">
          Failed to load analytics data. The service may be unreachable.
        </div>
      </>
    )
  }

  const dataValues = Object.values(data)
  const failed = dataValues.filter((v) => v === null).length
  const total = dataValues.length

  const error =
    failed === total
      ? 'Analytics service is unreachable. Please ensure the ANALYTICS_API_URL is set correctly in the Next.js environment.'
      : failed > 0
        ? `${failed} of ${total} analytics sections failed to load.`
        : null

  return (
    <>
      <PageHeader title="Analytics" fallbackHref="/admin" />

      <div className="mx-auto max-w-7xl space-y-6 pb-8">
        <DateFilterBar busy={fetching} />

        {error && (
          <div className="rounded-sm border border-danger-border/40 bg-danger-bg px-4 py-3 text-sm text-danger-fg">
            {error}
          </div>
        )}

        <PlatformKpiCards overview={overview} data={data} />

        <Tabs value={tab} onValueChange={setTab} className="w-full">
          <TabsList className="w-full justify-start overflow-x-auto sm:w-auto">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="growth">Growth</TabsTrigger>
            <TabsTrigger value="revenue">Revenue</TabsTrigger>
            <TabsTrigger value="content">Content</TabsTrigger>
            <TabsTrigger value="engagement">Engagement</TabsTrigger>
            <TabsTrigger value="risk">Risk</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="mt-6 space-y-6">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
              <EnrollmentChart data={data.enrollment} />
              <RevenueChart data={data.revenue} />
            </div>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
              <div className="space-y-2">
                <div className="flex justify-end">
                  <AllTimeChip />
                </div>
                <ScoreDistributionChart data={data.scores} />
              </div>
              <ActivityHeatmap data={data.heatmap} />
            </div>
          </TabsContent>

          <TabsContent value="growth" className="mt-6 space-y-6">
            <EnrollmentChart data={data.enrollment} />
            <RetentionTable data={data.retention} />
          </TabsContent>

          <TabsContent value="revenue" className="mt-6 space-y-6">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
              <RevenueChart data={data.revenue} />
              <div className="space-y-2">
                <div className="flex justify-end">
                  <AllTimeChip />
                </div>
                <ForecastChart data={data.forecast} />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="content" className="mt-6 space-y-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle>Academic catalog</CardTitle>
                  <CardDescription>Jump to any area to manage records</CardDescription>
                </div>
                <AllTimeChip />
              </CardHeader>
              <CardContent className="divide-y divide-border p-0">
                {CONTENT_ITEMS.map(({ key, label, href }) => (
                  <Link
                    key={key}
                    href={href}
                    className="flex items-center justify-between px-6 py-4 transition-colors hover:bg-muted/40"
                  >
                    <span className="font-medium text-foreground">{label}</span>
                    <span className="text-lg font-bold tabular-nums text-foreground">
                      {overview?.[key] ?? 0}
                    </span>
                  </Link>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="engagement" className="mt-6 space-y-6">
            <ActivityHeatmap data={data.heatmap} />
            <RetentionTable data={data.retention} />
          </TabsContent>

          <TabsContent value="risk" className="mt-6 space-y-6">
            <div className="flex justify-end">
              <AllTimeChip />
            </div>
            <AtRiskTable data={data.atRisk} />
          </TabsContent>
        </Tabs>
      </div>
    </>
  )
}