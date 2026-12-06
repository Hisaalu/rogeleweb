import type { Metadata } from 'next'
import { Suspense } from 'react'
import { getSessionUser } from '@/lib/auth'
import { listLearnerHomeworksServer } from '@/lib/homework.server'
import { ErrorToaster } from '@/components/error-toaster'
import { PageSkeleton } from '@/components/ui/page-skeleton'
import { LearnerHomeworkView } from './learner-homework-view'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Homework' }

function parsePositiveInt(value: string | undefined): number | undefined {
  if (!value) return undefined
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : undefined
}

async function HomeworkContent({
  classId,
  status,
  q,
  page,
}: {
  classId: number
  status?: string
  q?: string
  page: number
}) {
  const result = await listLearnerHomeworksServer({
    class_id: classId,
    status,
    q,
    page,
  })

  return (
    <LearnerHomeworkView
      homeworks={result.homeworks}
      meta={result.meta}
      currentPage={page}
      initialQuery={q ?? ''}
    />
  )
}

export default async function LearnerHomeworkPage({
  searchParams,
}: {
  searchParams: { status?: string; q?: string; page?: string }
}) {
  const session = await getSessionUser()
  if (!session) return null

  const page = parsePositiveInt(searchParams.page) ?? 1
  const status = searchParams.status
  const q = searchParams.q?.trim() || undefined

  return (
    <>
      <ErrorToaster />
      <Suspense
        key={`${status ?? ''}:${q ?? ''}:${page}`}
        fallback={<PageSkeleton variant="homework" />}
      >
        <HomeworkContent
          classId={session.class_id ?? 0}
          status={status}
          q={q}
          page={page}
        />
      </Suspense>
    </>
  )
}