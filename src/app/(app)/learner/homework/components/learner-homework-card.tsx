'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  Book,
  Bookmark,
  Calendar,
  Check,
  CheckCircle2,
  FileText,
  GraduationCap,
  Loader2,
  Share2,
  Star,
} from 'lucide-react'
import type { Homework } from '@/types/homework'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { useToast } from '@/components/ui/toast-provider'
import { toggleHomeworkBookmarkClient } from '@/lib/homework.client'
import { cn } from '@/lib/utils'

export type HomeworkSubmissionStatus = 'pending' | 'submitted' | 'graded'

export function getHomeworkSubmissionStatus(
  hw: Homework,
): HomeworkSubmissionStatus {
  if (hw.submission?.status === 'graded') return 'graded'
  if (
    hw.submission?.status === 'submitted' ||
    hw.submission?.status === 'late'
  ) {
    return 'submitted'
  }
  return 'pending'
}

function statusBorderClass(
  status: HomeworkSubmissionStatus,
  isLate: boolean,
): string {
  if (status === 'graded') return 'border-l-success-border'
  if (status === 'submitted') return 'border-l-brand-accent'
  if (isLate) return 'border-l-danger-border'
  return 'border-l-warning-border'
}

function HomeworkBookmarkButton({
  homeworkId,
  initialBookmarked,
  onAfterToggle,
}: {
  homeworkId: number
  initialBookmarked: boolean
  onAfterToggle?: (homeworkId: number, bookmarked: boolean) => void
}) {
  const { showToast } = useToast()
  const [bookmarked, setBookmarked] = useState(initialBookmarked)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setBookmarked(initialBookmarked)
  }, [initialBookmarked, homeworkId])

  async function handleToggle(e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    if (busy) return
    setBusy(true)
    try {
      const res = await toggleHomeworkBookmarkClient(homeworkId)
      setBookmarked(res.bookmarked)
      onAfterToggle?.(homeworkId, res.bookmarked)
      if (res.bookmarked) {
        showToast('Homework added to your Library!', 'success', {
          title: 'Saved for later',
        })
      } else {
        showToast('Homework removed from Library!', 'info')
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Could not update Library!'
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
      aria-label={
        bookmarked
          ? 'Remove homework from Library'
          : 'Save homework to Library'
      }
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
        ? new URL(
            `/learner/homework/${homeworkId}`,
            window.location.origin,
          ).toString()
        : `/learner/homework/${homeworkId}`

    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function'
    ) {
      try {
        await navigator.share({ title, text: title, url: shareUrl })
        return
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return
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

export function LearnerHomeworkCard({
  homework,
  initialBookmarked,
  onBookmarkToggle,
}: {
  homework: Homework
  initialBookmarked?: boolean
  onBookmarkToggle?: (homeworkId: number, bookmarked: boolean) => void
}) {
  const status = getHomeworkSubmissionStatus(homework)
  const dueDate = new Date(homework.due_date)
  const submission = homework.submission
  const isLate = status === 'pending' && dueDate.getTime() < Date.now()
  const isGraded = status === 'graded'
  const bookmarked = initialBookmarked ?? Boolean(homework.is_bookmarked)

  return (
    <Card
      className={cn(
        'flex h-full min-w-0 flex-col border-l-4 p-4 transition hover:-translate-y-1 hover:shadow-md sm:p-5',
        statusBorderClass(status, isLate),
      )}
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <h3 className="flex min-w-0 flex-1 items-center gap-2 text-base font-bold text-foreground sm:text-lg">
          <FileText
            size={16}
            className="shrink-0 text-brand-accent sm:size-[18px]"
          />
          <span className="truncate">{homework.title}</span>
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
          <span className="truncate">{homework.subject_name ?? 'General'}</span>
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
        {homework.class_name && (
          <span className="flex min-w-0 items-center gap-1">
            <GraduationCap
              size={12}
              className="shrink-0 text-brand-accent sm:size-[13px]"
            />
            <span className="truncate">{homework.class_name}</span>
          </span>
        )}
      </div>

      <p className="mb-4 line-clamp-2 text-[13px] text-muted-foreground sm:text-sm">
        {homework.description || 'No description provided'}
      </p>

      <div className="mt-auto space-y-2.5">
        {isGraded && submission?.grade !== undefined && (
          <div className="flex items-center justify-between rounded-md border border-success-border/30 bg-success-bg px-3 py-2">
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
        )}

        <div className="flex items-center gap-2">
          <HomeworkBookmarkButton
            homeworkId={homework.id}
            initialBookmarked={bookmarked}
            onAfterToggle={onBookmarkToggle}
          />
          <HomeworkShareButton
            homeworkId={homework.id}
            title={homework.title}
          />
        </div>

        <Link href={`/learner/homework/${homework.id}`} className="block w-full">
          <Button className="h-9 w-full text-xs sm:h-10 sm:text-sm">
            <span className="truncate">
              {isGraded
                ? 'View Feedback'
                : status === 'submitted'
                  ? 'View Submission'
                  : 'Submit Homework'}
            </span>
            <ArrowRight size={14} className="ml-1 hidden shrink-0 sm:block" />
          </Button>
        </Link>
      </div>
    </Card>
  )
}