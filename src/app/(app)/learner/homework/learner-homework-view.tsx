'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useSearchParams, usePathname } from 'next/navigation'
import { useRouter } from 'nextjs-toploader/app'
import {
  AlertCircle,
  ClipboardList,
  Clock,
  Star,
  FileText,
  Book,
  Calendar,
  GraduationCap,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
  Bookmark,
  Loader2,
  Share2,
  Check,
} from 'lucide-react'
import type { Homework } from '@/types/homework'
import { PageHeader } from '@/components/layout/page-header'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useToast } from '@/components/ui/toast-provider'
import { toggleHomeworkBookmarkClient } from '@/lib/homework.client'
import { cn } from '@/lib/utils'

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

function HomeworkBookmarkButton({
  homeworkId,
  initialBookmarked,
}: {
  homeworkId: number
  initialBookmarked: boolean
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

function HomeworkShareButton({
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

export function LearnerHomeworkView({
  homeworks,
  meta,
  currentPage,
  initialQuery,
}: {
  homeworks: Homework[]
  meta: { page: number; per_page: number; total: number; last_page: number }
  currentPage: number
  initialQuery: string
}) {
  const pathname = usePathname()
  const params = useSearchParams()
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const currentStatus = params.get('status') ?? ''

  const [query, setQuery] = useState(initialQuery)
  const [searchOpen, setSearchOpen] = useState(Boolean(initialQuery))

  const total = meta.total
  const pending = homeworks.filter((h) => submissionStatus(h) === 'pending').length
  const graded = homeworks.filter((h) => submissionStatus(h) === 'graded').length

  function setStatus(status: string) {
    const sp = new URLSearchParams(params.toString())
    if (status) sp.set('status', status)
    else sp.delete('status')
    sp.delete('page')
    const qs = sp.toString()
    return qs ? `${pathname}?${qs}` : pathname
  }

  function pageHref(targetPage: number) {
    const sp = new URLSearchParams(params.toString())
    if (targetPage > 1) sp.set('page', String(targetPage))
    else sp.delete('page')
    const qs = sp.toString()
    return qs ? `${pathname}?${qs}` : pathname
  }

  function submitSearch(value: string) {
    const sp = new URLSearchParams(params.toString())
    if (value.trim()) sp.set('q', value.trim())
    else sp.delete('q')
    sp.delete('page')
    const qs = sp.toString()
    startTransition(() => {
      router.replace(qs ? `${pathname}?${qs}` : pathname)
    })
  }

  function clearSearch() {
    setQuery('')
    const sp = new URLSearchParams(params.toString())
    sp.delete('q')
    sp.delete('page')
    const qs = sp.toString()
    startTransition(() => {
      router.replace(qs ? `${pathname}?${qs}` : pathname)
    })
  }

  const hasPrev = currentPage > 1
  const hasNext = currentPage < meta.last_page

  const searchTrigger = (
    <button
      type="button"
      onClick={() => setSearchOpen((prev) => !prev)}
      aria-label={searchOpen ? 'Close search' : 'Search homework'}
      className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-background/40 text-foreground ring-1 ring-inset ring-white/20 transition hover:bg-muted/80"
    >
      {searchOpen ? <X size={18} /> : <Search size={18} />}
    </button>
  )

  return (
    <>
      <PageHeader
        title="Homework"
        fallbackHref="/learner/dashboard"
        action={searchTrigger}
      />

      <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:py-8">
        {searchOpen && (
          <Card className="p-3 sm:p-4">
            <form
              onSubmit={(e) => {
                e.preventDefault()
                submitSearch(query)
              }}
              className="flex flex-col gap-2 sm:flex-row sm:items-center"
            >
              <div className="relative w-full flex-1">
                <Search
                  size={16}
                  className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search homework by title or description..."
                  className="pl-8 pr-8"
                  aria-label="Search homework"
                  autoFocus
                />
                {query && (
                  <button
                    type="button"
                    onClick={clearSearch}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
              <div className="flex gap-2">
                <Button type="submit" disabled={isPending} className="flex-1 sm:flex-none">
                  {isPending ? 'Searching...' : 'Search'}
                </Button>
                {initialQuery && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={clearSearch}
                    className="flex-1 sm:flex-none"
                  >
                    Clear
                  </Button>
                )}
              </div>
            </form>
          </Card>
        )}

        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
          <Card className="flex min-w-0 items-center gap-3 p-4 sm:gap-4 sm:p-5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-brand-primary/10 text-brand-primary sm:h-12 sm:w-12">
              <ClipboardList size={20} className="sm:hidden" />
              <ClipboardList size={22} className="hidden sm:block" />
            </div>
            <div className="min-w-0">
              <p className="text-xl font-bold tabular-nums text-foreground sm:text-2xl">
                {total}
              </p>
              <p className="truncate text-[11px] font-medium text-muted-foreground sm:text-xs">
                Total Assignments
              </p>
            </div>
          </Card>

          <Card className="flex min-w-0 items-center gap-3 p-4 sm:gap-4 sm:p-5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-warning-bg text-warning-fg sm:h-12 sm:w-12">
              <Clock size={20} className="sm:hidden" />
              <Clock size={22} className="hidden sm:block" />
            </div>
            <div className="min-w-0">
              <p className="text-xl font-bold tabular-nums text-foreground sm:text-2xl">
                {pending}
              </p>
              <p className="truncate text-[11px] font-medium text-muted-foreground sm:text-xs">
                Pending · this page
              </p>
            </div>
          </Card>

          <Card className="col-span-2 flex min-w-0 items-center gap-3 p-4 sm:gap-4 sm:p-5 lg:col-span-1">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-success-bg text-success-fg sm:h-12 sm:w-12">
              <Star size={20} className="sm:hidden" />
              <Star size={22} className="hidden sm:block" />
            </div>
            <div className="min-w-0">
              <p className="text-xl font-bold tabular-nums text-foreground sm:text-2xl">
                {graded}
              </p>
              <p className="truncate text-[11px] font-medium text-muted-foreground sm:text-xs">
                Graded · this page
              </p>
            </div>
          </Card>
        </div>

        <div className="flex w-full max-w-full flex-wrap items-center gap-1 overflow-x-auto rounded-md border border-border bg-card p-1 sm:w-fit">
          <Link href={setStatus('')}>
            <Button variant={!currentStatus ? 'primary' : 'ghost'} size="sm">
              <ClipboardList size={15} /> All
            </Button>
          </Link>
          <Link href={setStatus('pending')}>
            <Button variant={currentStatus === 'pending' ? 'primary' : 'ghost'} size="sm">
              <Clock size={15} /> Pending
            </Button>
          </Link>
          <Link href={setStatus('graded')}>
            <Button variant={currentStatus === 'graded' ? 'primary' : 'ghost'} size="sm">
              <Star size={15} /> Graded
            </Button>
          </Link>
        </div>

        {homeworks.length === 0 ? (
          <Card className="border-dashed px-6 py-16 text-center">
            <ClipboardList
              size={40}
              className="mx-auto mb-4 text-brand-accent opacity-30"
            />
            {initialQuery || currentStatus ? (
              <>
                <h3 className="text-xl font-bold text-foreground">
                  No homework matches
                  {initialQuery && <> for &ldquo;{initialQuery}&rdquo;</>}
                  {currentStatus && <> with status &ldquo;{currentStatus}&rdquo;</>}
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Try a different search term or{' '}
                  <Link
                    href={pathname}
                    className="font-medium text-brand-accent underline-offset-2 hover:underline"
                  >
                    clear all filters
                  </Link>
                  .
                </p>
              </>
            ) : (
              <>
                <h3 className="text-xl font-bold text-foreground">No Homework Assigned</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  You don&apos;t have any homework at the moment. Check back later!
                </p>
              </>
            )}
          </Card>
        ) : (
          <>
            <div className="grid auto-rows-fr grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
              {homeworks.map((hw) => {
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
                        <Book
                          size={12}
                          className="shrink-0 text-brand-accent sm:size-[13px]"
                        />
                        <span className="truncate">{hw.subject_name}</span>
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
                        <HomeworkBookmarkButton
                          homeworkId={hw.id}
                          initialBookmarked={Boolean(hw.is_bookmarked)}
                        />
                        <HomeworkShareButton
                          homeworkId={hw.id}
                          title={hw.title}
                        />
                      </div>

                      <Link href={`/learner/homework/${hw.id}`} className="block w-full">
                        <Button className="h-9 w-full text-xs sm:h-10 sm:text-sm">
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
                        </Button>
                      </Link>
                    </div>
                  </Card>
                )
              })}
            </div>

            {meta.last_page > 1 && (
              <div className="flex items-center justify-center gap-3 pt-6">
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
        )}
      </div>
    </>
  )
}