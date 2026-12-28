'use client'

import { BookOpen, HelpCircle } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import type { AdminOverview } from '@/types/admin'
import type { AnalyticsData } from '../analytics-view'

export function KpiCards({
  data,
  overview,
}: {
  data: AnalyticsData
  overview: AdminOverview | null
}) {
  const avgScore = data.scores?.average ?? 0
  const passingPct = data.scores?.passing_pct ?? 0
  const catalogSummary = [
    `${overview?.total_classes ?? 0} classes`,
    `${overview?.total_subjects ?? 0} subjects`,
    `${overview?.total_lessons ?? 0} lessons`,
    `${overview?.total_quizzes ?? 0} quizzes`,
  ].join(' · ')

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
      <Card className="transition-shadow hover:shadow-md">
        <CardContent className="flex items-center justify-between gap-4 p-4 sm:p-5">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Average score</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{avgScore.toFixed(1)}%</p>
            <p className="mt-1 text-xs text-muted-foreground">{passingPct.toFixed(0)}% passing rate</p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-primary/10 text-brand-primary">
            <HelpCircle size={18} />
          </div>
        </CardContent>
      </Card>

      <Card className="transition-shadow hover:shadow-md">
        <CardContent className="flex items-center justify-between gap-4 p-4 sm:p-5">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">Learning catalog</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">
              {(overview?.total_lessons ?? 0) + (overview?.total_quizzes ?? 0)} items
            </p>
            <p className="mt-1 truncate text-xs text-muted-foreground">{catalogSummary}</p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-accent/10 text-brand-accent">
            <BookOpen size={18} />
          </div>
        </CardContent>
      </Card>
    </div>
  )
}