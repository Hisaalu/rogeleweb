import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { getQuizServer, listQuestionsServer } from '@/lib/quizzes.server'
import {
  getTrialStatusServer,
  getActiveSubscriptionServer,
} from '@/lib/dashboard.server'
import { getAccessReason } from '@/lib/access'
import { fetchPublicSettings } from '@/lib/settings.server'
import { PageSkeleton } from '@/components/ui/page-skeleton'
import { TakeQuizView } from './take-quiz-view'
import type { Metadata } from 'next'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export async function generateMetadata({
  params,
}: {
  params: { id: string }
}): Promise<Metadata> {
  const id = Number(params.id)
  if (!Number.isFinite(id)) return { title: 'Quiz' }
  try {
    const [quiz, settings] = await Promise.all([
      getQuizServer(id),
      fetchPublicSettings(),
    ])
    const siteTitle = settings['site.browser_title']?.trim() || 'NexaT'
    const quizTitle = quiz?.title?.trim()
    return {
      title: quizTitle ? `${quizTitle}` : `Quiz | ${siteTitle}`,
    }
  } catch {
    return { title: 'Quiz' }
  }
}

async function TakeQuizContent({ id }: { id: number }) {
  const [trial, subscription] = await Promise.all([
    getTrialStatusServer(),
    getActiveSubscriptionServer(),
  ])

  const reason = getAccessReason(subscription, trial)
  if (reason !== 'ok') redirect(`/learner/quizzes?locked=${reason}`)

  const [quiz, questions] = await Promise.all([
    getQuizServer(id),
    listQuestionsServer(id),
  ])

  if (!quiz) redirect('/learner/quizzes?error=not_found')
  if (questions.length === 0) redirect('/learner/quizzes?error=no_questions')

  return <TakeQuizView quiz={quiz} questions={questions} />
}

export default async function TakeQuizPage({
  params,
}: {
  params: { id: string }
}) {
  const id = Number(params.id)
  if (!Number.isFinite(id)) redirect('/learner/quizzes?error=not_found')

  return (
    <Suspense
      key={`quiz:${id}`}
      fallback={<PageSkeleton variant="quiz-take" />}
    >
      <TakeQuizContent id={id} />
    </Suspense>
  )
}