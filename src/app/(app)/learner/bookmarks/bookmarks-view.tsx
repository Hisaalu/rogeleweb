'use client'

import Link from 'next/link'
import {
  Clock,
  AlertCircle,
  ArrowRight,
  BookOpen,
  Bookmark,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileText,
  GraduationCap,
  Loader2,
  Search,
  Share2,
  Star,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import type { Lesson } from '@/types/lesson'
import type { Homework } from '@/types/homework'
import type { Subject } from '@/types/admin'
import { PageHeader } from '@/components/layout/page-header'
import { LearnerLessonCard } from '../lessons/components/learner-lesson-card'
import { toggleLessonBookmarkClient } from '@/lib/lessons.client'
import { toggleHomeworkBookmarkClient } from '@/lib/homework.client'
import { useToast } from '@/components/ui/toast-provider'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

interface BookmarksMeta {
  page: number
  per_page: number
  total: number
  last_page: number
}

function submissionStatus(hw: Homework): 'pending' | 'submitted' | 'graded' {
  if (hw.submission?.status === 'graded') return 'graded'
  if (hw.submission?.status === 'submitted' || hw.submission?.status === 'late') return 'submitted'
  return 'pending'
}

function statusBorderClass(status: 'pending' | 'submitted' | 'graded', isLate: boolean): string {
  if (status === 'graded') return 'border-l-success-border'
  if (status === 'submitted') return 'border-l-brand-accent'
  if (isLate) return 'border-l-danger-border'
  return 'border-l-warning-border'
}

function SavedHomeworkBookmarkButton({
  homeworkId,
  initialBookmarked,
  onAfterToggle,
}: {
  homeworkId: number
  initialBookmarked: boolean
  onAfterToggle: (homeworkId: number, bookmarked: boolean) => void
}) {
  const { showToast } = useToast()
  const [bookmarked, setBookmarked] = useState(initialBookmarked)
  const [busy, setBusy] = useState(false)

  async function handleToggle(e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    if (busy) return
    setBusy(true)
    try {
      const res = await toggleHomeworkBookmarkClient(homeworkId)
      setBookmarked(res.bookmarked)
      onAfterToggle(homeworkId, res.bookmarked)
      if (res.bookmarked) {
        showToast('Homework added to your Library!', 'success', { title: 'Saved for later' })
      } else {
        showToast('Homework removed from Library!', 'info')
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not update Library!'
      showToast(message, 'error', { title: 'Library update failed!' })
    } finally {
      setBusy(false)
    }
  }

  const label = bookmarked ? 'Saved' : 'Save'

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={busy}
      aria-label={bookmarked ? 'Remove homework from Library' : 'Save homework to Library'}
      title={bookmarked ? 'Saved' : 'Save to Library'}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-muted/70 hover:text-foreground disabled:opacity-50"
    >
      {busy ? (
        <Loader2 size={14} className="animate-spin text-brand-accent" />
      ) : (
        <Bookmark
          size={14}
          className="text-brand-accent"
          fill={bookmarked ? 'currentColor' : 'none'}
        />
      )}
      <span>{label}</span>
    </button>
  )
}

function SavedHomeworkShareButton({
  homeworkId,
  title,
}: {
  homeworkId: number
  title: string
}) {
  const { showToast } = useToast()
  const [copied, setCopied] = useState(false)

  async function handleShare(e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()

    const shareUrl =
      typeof window !== 'undefined'
        ? new URL(`/learner/homework/${homeworkId}`, window.location.origin).toString()
        : `/learner/homework/${homeworkId}`

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title,
          text: title,
          url: shareUrl,
        })
        return
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return
        }
      }
    }

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl)
        setCopied(true)
        showToast('Homework link copied to clipboard!', 'success')
        setTimeout(() => setCopied(false), 2000)
      } else {
        showToast(shareUrl, 'info', { title: 'Copy homework link' })
      }
    } catch {
      showToast('Could not share homework link!', 'error')
    }
  }

  const label = copied ? 'Copied' : 'Share'

  return (
    <button
      type="button"
      onClick={handleShare}
      aria-label={`Share ${title}`}
      title={label}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-muted/70 hover:text-foreground"
    >
      {copied ? (
        <Check size={14} className="text-success-fg" />
      ) : (
        <Share2 size={14} className="text-brand-accent" />
      )}
      <span>{label}</span>
    </button>
  )
}

export function BookmarksView({
  lessons,
  homeworks = [],
  meta,
  currentPage,
}: {
  lessons: Lesson[]
  homeworks?: Homework[]
  subjects?: Subject[]
  meta: BookmarksMeta
  currentPage: number
}) {
  const pathname = usePathname()
  const params = useSearchParams()
  const [removedIds, setRemovedIds] = useState<Set<number>>(new Set())
  const [removedHomeworkIds, setRemovedHomeworkIds] = useState<Set<number>>(new Set())
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [activeTab, setActiveTab] = useState<'lessons' | 'assignments'>('lessons')

  const handleToggle = useCallback(async (id: number): Promise<boolean> => {
    const res = await toggleLessonBookmarkClient(id)
    setRemovedIds((prev) => {
      const next = new Set(prev)
      if (res.bookmarked) next.delete(id)
      else next.add(id)
      return next
    })
    return res.bookmarked
  }, [])

  const handleHomeworkBookmarkedChange = useCallback(
    (homeworkId: number, bookmarked: boolean) => {
      setRemovedHomeworkIds((prev) => {
        const next = new Set(prev)
        if (bookmarked) next.delete(homeworkId)
        else next.add(homeworkId)
        return next
      })
    },
    [],
  )

  const normalizedQuery = searchQuery.trim().toLowerCase()

  const visibleLessons = lessons
    .filter((l) => !removedIds.has(l.id))
    .filter((l) => {
      if (!normalizedQuery) return true
      return (
        l.title.toLowerCase().includes(normalizedQuery) ||
        Boolean(l.content && l.content.toLowerCase().includes(normalizedQuery)) ||
        Boolean(l.subject_name && l.subject_name.toLowerCase().includes(normalizedQuery))
      )
    })

  const visibleHomeworks = homeworks
    .filter((hw) => !removedHomeworkIds.has(hw.id))
    .filter((hw) => {
      if (!normalizedQuery) return true
      return (
        hw.title.toLowerCase().includes(normalizedQuery) ||
        Boolean(hw.description && hw.description.toLowerCase().includes(normalizedQuery)) ||
        Boolean(hw.subject_name && hw.subject_name.toLowerCase().includes(normalizedQuery)) ||
        Boolean(hw.class_name && hw.class_name.toLowerCase().includes(normalizedQuery))
      )
    })

  useEffect(() => {
    if (!normalizedQuery) return
    if (activeTab === 'lessons' && visibleLessons.length === 0 && visibleHomeworks.length > 0) {
      setActiveTab('assignments')
    } else if (
      activeTab === 'assignments' &&
      visibleHomeworks.length === 0 &&
      visibleLessons.length > 0
    ) {
      setActiveTab('lessons')
    }
  }, [normalizedQuery, activeTab, visibleLessons.length, visibleHomeworks.length])

  function toggleSearch() {
    setSearchOpen((prev) => {
      const next = !prev
      if (!next) setSearchQuery('')
      return next
    })
  }

  function pageHref(targetPage: number): string {
    const sp = new URLSearchParams(params.toString())
    if (targetPage > 1) sp.set('page', String(targetPage))
    else sp.delete('page')
    const qs = sp.toString()
    return qs ? `${pathname}?${qs}` : pathname
  }

  const hasPrev = currentPage > 1
  const hasNext = currentPage < meta.last_page

  const searchTrigger = (
    <button
      type="button"
      onClick={toggleSearch}
      aria-label={searchOpen ? 'Close search' : 'Search library'}
      className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-background/40 text-foreground ring-1 ring-inset ring-white/20 transition hover:bg-muted/80"
    >
      {searchOpen ? <X size={18} /> : <Search size={18} />}
    </button>
  )

  return (
    <>
      <PageHeader
        title="Library"
        fallbackHref="/learner/lessons"
        action={searchTrigger}
      />

      <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {searchOpen && (
          <Card className="p-3 sm:p-4">
            <div className="relative flex items-center gap-2">
              <Search
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search saved lessons or assignments..."
                className="pl-9 pr-9"
                aria-label="Search saved lessons or assignments"
                autoFocus
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search query"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </Card>
        )}

        <div
          role="tablist"
          aria-label="Library sections"
          className="grid grid-cols-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'lessons'}
            onClick={() => setActiveTab('lessons')}
            className={cn(
              'flex items-center justify-center px-3 py-2.5 text-sm font-semibold transition',
              activeTab === 'lessons'
                ? 'text-foreground'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <span className="relative inline-flex items-center gap-2 pb-1">
              <BookOpen size={15} />
              <span>Lessons</span>
              {activeTab === 'lessons' && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-0 h-[2px] rounded-full bg-current"
                  style={{ left: '-30%', right: '-30%' }}
                />
              )}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'assignments'}
            onClick={() => setActiveTab('assignments')}
            className={cn(
              'flex items-center justify-center px-3 py-2.5 text-sm font-semibold transition',
              activeTab === 'assignments'
                ? 'text-foreground'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <span className="relative inline-flex items-center gap-2 pb-1">
              <ClipboardList size={15} />
              <span>Assignments</span>
              {activeTab === 'assignments' && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-0 h-[2px] rounded-full bg-current"
                  style={{ left: '-30%', right: '-30%' }}
                />
              )}
            </span>
          </button>
        </div>

        {activeTab === 'lessons' ? (
          visibleLessons.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
              <div
                className="mx-auto mb-5 flex h-24 w-24 items-center justify-center rounded-full"
                style={{
                  backgroundColor:
                    'color-mix(in srgb, var(--brand-accent) 12%, transparent)',
                }}
              >
                <Bookmark size={40} style={{ color: 'var(--brand-accent)' }} />
              </div>
              <h3 className="mb-2 text-xl font-semibold text-foreground">
                No lessons found
              </h3>
              <p className="mx-auto mb-6 max-w-md text-sm text-muted-foreground">
                {normalizedQuery
                  ? `No saved lessons matched "${searchQuery.trim()}".`
                  : 'Tap the Library icon on any lesson to add it to your library.'}
              </p>
              {normalizedQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white"
                  style={{ backgroundColor: 'var(--brand-primary)' }}
                >
                  Clear search
                </button>
              ) : (
                <Link
                  href="/learner/lessons"
                  className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white"
                  style={{ backgroundColor: 'var(--brand-primary)' }}
                >
                  Browse lessons
                </Link>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {visibleLessons.map((lesson) => (
                  <LearnerLessonCard
                    key={lesson.id}
                    lesson={{ ...lesson, is_bookmarked: true }}
                    onToggleBookmark={handleToggle}
                    from="bookmarks"
                  />
                ))}
              </div>

              {meta.last_page > 1 && !normalizedQuery && (
                <div className="flex items-center justify-center gap-3 pt-2">
                  <Link
                    href={pageHref(Math.max(1, currentPage - 1))}
                    aria-disabled={!hasPrev}
                    className={
                      !hasPrev
                        ? 'pointer-events-none inline-flex items-center gap-1 rounded-full border border-border px-4 py-2 text-sm text-muted-foreground opacity-50'
                        : 'inline-flex items-center gap-1 rounded-full border border-border px-4 py-2 text-sm transition hover:bg-muted'
                    }
                  >
                    <ChevronLeft size={14} /> Previous
                  </Link>
                  <span className="text-xs text-muted-foreground">
                    Page {currentPage} of {meta.last_page}
                  </span>
                  <Link
                    href={pageHref(Math.min(meta.last_page, currentPage + 1))}
                    aria-disabled={!hasNext}
                    className={
                      !hasNext
                        ? 'pointer-events-none inline-flex items-center gap-1 rounded-full border border-border px-4 py-2 text-sm text-muted-foreground opacity-50'
                        : 'inline-flex items-center gap-1 rounded-full border border-border px-4 py-2 text-sm transition hover:bg-muted'
                    }
                  >
                    Next <ChevronRight size={14} />
                  </Link>
                </div>
              )}
            </>
          )
        ) : visibleHomeworks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
            <div
              className="mx-auto mb-5 flex h-24 w-24 items-center justify-center rounded-full"
              style={{
                backgroundColor:
                  'color-mix(in srgb, var(--brand-accent) 12%, transparent)',
              }}
            >
              <Bookmark size={40} style={{ color: 'var(--brand-accent)' }} />
            </div>
            <h3 className="mb-2 text-xl font-semibold text-foreground">
              No assignments found
            </h3>
            <p className="mx-auto mb-6 max-w-md text-sm text-muted-foreground">
              {normalizedQuery
                ? `No saved assignments matched "${searchQuery.trim()}".`
                : 'Bookmark any homework assignment to save it to your library.'}
            </p>
            {normalizedQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white"
                style={{ backgroundColor: 'var(--brand-primary)' }}
              >
                Clear search
              </button>
            ) : (
              <Link
                href="/learner/homework"
                className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white"
                style={{ backgroundColor: 'var(--brand-primary)' }}
              >
                Browse homework
              </Link>
            )}
          </div>
        ) : (
          <div className="grid auto-rows-fr grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
            {visibleHomeworks.map((hw) => {
              const status = submissionStatus(hw)
              const dueDate = new Date(hw.due_date)
              const submission = hw.submission
              const isLate = status === 'pending' && dueDate.getTime() < Date.now()
              const isGraded = status === 'graded'

              return (
                <Card
                  key={hw.id}
                  className={cn(
                    'flex min-w-0 flex-col border-l-4 p-4 transition hover:-translate-y-1 hover:shadow-md sm:p-5',
                    'h-full',
                    statusBorderClass(status, isLate),
                  )}
                >
                  <div className="mb-3 flex items-start justify-between gap-2">
                    <h3 className="flex min-w-0 flex-1 items-center gap-2 text-base font-bold text-foreground sm:text-lg">
                      <FileText
                        size={16}
                        className="shrink-0 text-brand-accent sm:size-[18px]"
                      />
                      <span className="truncate">{hw.title}</span>
                    </h3>
                    <div className="shrink-0">
                      {isGraded ? (
                        <span className="flex items-center gap-1 rounded-full bg-success-border px-2.5 py-1 text-[10px] font-bold tracking-wider text-white shadow-sm">
                          <CheckCircle2 size={12} /> Graded
                        </span>
                      ) : status === 'submitted' ? (
                        <span className="rounded-full bg-brand-accent/10 px-2 py-0.5 text-[9px] font-bold tracking-wider text-brand-accent sm:px-2.5 sm:py-1 sm:text-[10px]">
                          Submitted
                        </span>
                      ) : isLate ? (
                        <span className="rounded-full bg-danger-bg px-2 py-0.5 text-[9px] font-bold tracking-wider text-danger-fg sm:px-2.5 sm:py-1 sm:text-[10px]">
                          Late
                        </span>
                      ) : (
                        <span className="rounded-full bg-warning-bg px-2 py-0.5 text-[9px] font-bold tracking-wider text-warning-fg sm:px-2.5 sm:py-1 sm:text-[10px]">
                          Pending
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mb-3 flex flex-wrap gap-x-3 gap-y-1.5 text-[11px] text-muted-foreground sm:text-xs">
                    <span className="flex min-w-0 items-center gap-1">
                      <BookOpen
                        size={12}
                        className="shrink-0 text-brand-accent sm:size-[13px]"
                      />
                      <span className="truncate">{hw.subject_name ?? 'General'}</span>
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar
                        size={12}
                        className="shrink-0 text-brand-accent sm:size-[13px]"
                      />
                      <span className="whitespace-nowrap">
                        Due: {dueDate.toLocaleDateString()}{' '}
                        {dueDate.toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </span>
                    {hw.class_name && (
                      <span className="flex min-w-0 items-center gap-1">
                        <GraduationCap
                          size={12}
                          className="shrink-0 text-brand-accent sm:size-[13px]"
                        />
                        <span className="truncate">{hw.class_name}</span>
                      </span>
                    )}
                  </div>

                  <p className="mb-4 line-clamp-2 text-[13px] text-muted-foreground sm:text-sm">
                    {hw.description || 'No description provided'}
                  </p>

                  {isGraded && submission?.grade !== undefined ? (
                    <div className="mb-4 flex items-center justify-between rounded-md border border-success-border/30 bg-success-bg px-3 py-2">
                      <div className="flex items-center gap-2">
                        <Star size={16} className="text-success-fg" />
                        <span className="text-sm font-bold text-success-fg">
                          {submission.grade}%
                        </span>
                      </div>
                      <span className="text-xs font-medium text-success-fg/80">
                        Final Score
                      </span>
                    </div>
                  ) : status === 'submitted' ? (
                    <div className="mb-4 flex items-center justify-between rounded-md border border-brand-accent/30 bg-brand-accent/10 px-3 py-2">
                      <div className="flex items-center gap-2">
                        <Clock size={16} className="text-brand-accent" />
                        <span className="text-sm font-bold text-brand-accent">
                          Awaiting Grading
                        </span>
                      </div>
                      <span className="text-xs font-medium text-brand-accent/80">
                        Submitted
                      </span>
                    </div>
                  ) : (
                    <div
                      className={cn(
                        'mb-4 flex items-center justify-between rounded-md border px-3 py-2',
                        isLate
                          ? 'border-danger-border/30 bg-danger-bg text-danger-fg'
                          : 'border-warning-border/30 bg-warning-bg text-warning-fg',
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <AlertCircle size={16} />
                        <span className="text-sm font-bold">
                          {isLate ? 'Overdue · Not Attempted' : 'Not Attempted'}
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="mt-auto space-y-2">
                    <div className="flex items-center gap-2">
                      <SavedHomeworkBookmarkButton
                        homeworkId={hw.id}
                        initialBookmarked={true}
                        onAfterToggle={handleHomeworkBookmarkedChange}
                      />
                      <SavedHomeworkShareButton
                        homeworkId={hw.id}
                        title={hw.title}
                      />
                    </div>

                    <Link href={`/learner/homework/${hw.id}`} className="block w-full">
                      <button
                        type="button"
                        className="inline-flex h-9 w-full items-center justify-center rounded-md bg-brand-primary px-4 text-xs font-semibold text-white transition hover:opacity-90 sm:h-10 sm:text-sm"
                      >
                        <span className="truncate">
                          {isGraded
                            ? 'View Feedback'
                            : status === 'submitted'
                            ? 'View Submission'
                            : 'Submit Homework'}
                        </span>
                        <ArrowRight
                          size={14}
                          className="ml-1 hidden shrink-0 sm:block"
                        />
                      </button>
                    </Link>
                  </div>
                </Card>
              )
            })}
          </div>
        )}
      </div>
    </>
  )
}