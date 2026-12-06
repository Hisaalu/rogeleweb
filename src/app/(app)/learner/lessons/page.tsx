import type { Metadata } from 'next'
import { Suspense } from 'react'
import { getSessionUser } from '@/lib/auth'
import {
  getBookmarkCountServer,
  listLessonsServer,
  listSubjectsServer,
} from '@/lib/lessons.server'
import { ErrorToaster } from '@/components/error-toaster'
import { PageSkeleton } from '@/components/ui/page-skeleton'
import { LearnerLessonsView } from './learner-lessons-view'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Learning Materials',
}

function parsePositiveInt(value: string | undefined): number | undefined {
  if (!value) return undefined
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : undefined
}

async function LessonsContent({
  q,
  subjectId,
  page,
  classId,
}: {
  q: string
  subjectId?: number
  page: number
  classId?: number
}) {
  const [result, subjects, bookmarkCount] = await Promise.all([
    listLessonsServer({
      q: q || undefined,
      subject_id: subjectId,
      class_id: classId,
      page,
      per_page: 12,
    }),
    listSubjectsServer(classId),
    getBookmarkCountServer(),
  ])

  return (
    <LearnerLessonsView
      key={`${q}:${subjectId ?? ''}:${page}`}
      lessons={result.lessons}
      subjects={subjects}
      bookmarkCount={bookmarkCount}
      meta={result.meta}
      currentPage={page}
    />
  )
}

export default async function LearnerLessonsPage({
  searchParams,
}: {
  searchParams: {
    q?: string
    subject_id?: string
    page?: string
    locked?: string
  }
}) {
  const session = await getSessionUser()
  if (!session) return null

  const q = searchParams.q?.trim() ?? ''
  const subjectId = parsePositiveInt(searchParams.subject_id)
  const page = parsePositiveInt(searchParams.page) ?? 1

  return (
    <>
      <ErrorToaster />
      <Suspense
        key={`${q}:${subjectId ?? ''}:${page}`}
        fallback={<PageSkeleton variant="lessons" />}
      >
        <LessonsContent
          q={q}
          subjectId={subjectId}
          page={page}
          classId={session.class_id ?? undefined}
        />
      </Suspense>
    </>
  )
}