import type { Metadata } from 'next'
import { Suspense } from 'react'
import { getSessionUser } from '@/lib/auth'
import { listQuizzesServer, listMyAttemptsServer } from '@/lib/quizzes.server'
import { PremiumGate } from '@/components/premium-gate'
import { ErrorToaster } from '@/components/error-toaster'
import { PageSkeleton } from '@/components/ui/page-skeleton'
import { LearnerQuizzesView } from './learner-quizzes-view'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = { title: 'Practice Quizzes' }

async function QuizzesContent({
  classId,
  safePage,
}: {
  classId?: number
  safePage: number
}) {
  const [result, attempts] = await Promise.all([
    listQuizzesServer({
      class_id: classId,
      page: safePage,
      per_page: 12,
    }),
    listMyAttemptsServer(),
  ])

  return (
    <LearnerQuizzesView
      quizzes={result.quizzes}
      attempts={attempts}
      meta={result.meta}
      currentPage={safePage}
    />
  )
}

export default async function LearnerQuizzesPage({
  searchParams,
}: {
  searchParams: { locked?: string; error?: string; page?: string }
}) {
  const session = await getSessionUser()
  if (!session) return null

  const lockedReason =
    searchParams.locked === 'trial_expired' ||
    searchParams.locked === 'no_plan'
      ? searchParams.locked
      : null

  const page = Number(searchParams.page)
  const safePage = Number.isFinite(page) && page > 0 ? Math.floor(page) : 1

  return (
    <>
      <ErrorToaster />
      <Suspense
        key={`page:${safePage}`}
        fallback={<PageSkeleton variant="quizzes" />}
      >
        <QuizzesContent
          classId={session.class_id ?? undefined}
          safePage={safePage}
        />
      </Suspense>
      {lockedReason && (
        <PremiumGate open context="quiz" reason={lockedReason} />
      )}
    </>
  )
}