'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import {
  BookOpen,
  Bookmark,
  Clock,
  Eye,
  GraduationCap,
  Paperclip,
  User,
  ArrowRight,
  Loader2,
  Share2,
  Check,
} from 'lucide-react'
import { getYoutubeId, truncate, formatNumber } from '@/lib/utils'
import { useToast } from '@/components/ui/toast-provider'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import type { Lesson } from '@/types/lesson'

const accentStyle = { color: 'var(--brand-accent)' } as const
const accentBadgeStyle = {
  backgroundColor: 'var(--brand-accent)',
  color: 'hsl(var(--primary-foreground))',
} as const

export function LearnerLessonCard({
  lesson,
  onToggleBookmark,
  from,
}: {
  lesson: Lesson
  onToggleBookmark: (id: number) => Promise<boolean>
  from?: string
}) {
  const { showToast } = useToast()
  const [bookmarked, setBookmarked] = useState(lesson.is_bookmarked)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    setBookmarked(lesson.is_bookmarked)
  }, [lesson.is_bookmarked, lesson.id])

  const youtubeId = getYoutubeId(lesson.video_url)

  const href = from
    ? `/learner/lessons/${lesson.id}?from=${encodeURIComponent(from)}`
    : `/learner/lessons/${lesson.id}`

  const bookmarkHintLabel = 'Save to Library'
  const bookmarkButtonLabel = bookmarked ? 'Saved' : 'Save'
  const shareActionLabel = copied ? 'Copied' : 'Share'

  async function handleBookmark(e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    if (busy) return
    setBusy(true)
    try {
      const result = await onToggleBookmark(lesson.id)
      setBookmarked(result)
      if (result) {
        showToast('Lesson added to your Library!', 'success', { title: 'Saved for later' })
      } else {
        showToast('Lesson removed from Library!', 'info')
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Could not update Library!'
      showToast(message, 'error', { title: 'Library update failed!' })
    } finally {
      setBusy(false)
    }
  }

  async function handleShare(e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()

    const shareUrl =
      typeof window !== 'undefined'
        ? new URL(`/learner/lessons/${lesson.id}`, window.location.origin).toString()
        : `/learner/lessons/${lesson.id}`

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: lesson.title,
          text: lesson.title,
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
        showToast('Lesson link copied to clipboard!', 'success')
        setTimeout(() => setCopied(false), 2000)
      } else {
        showToast(shareUrl, 'info', { title: 'Copy lesson link' })
      }
    } catch {
      showToast('Could not share lesson link!', 'error')
    }
  }

  return (
    <Card className="group flex flex-col overflow-hidden transition hover:-translate-y-1 hover:shadow-xl">
      <div
        className="relative h-[180px] overflow-hidden"
        style={{ backgroundColor: 'var(--brand-primary)' }}
      >
        {youtubeId ? (
          <img
            src={`https://img.youtube.com/vi/${youtubeId}/0.jpg`}
            alt={lesson.title}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <BookOpen size={56} className="text-white opacity-40" />
          </div>
        )}

        {lesson.duration ? (
          <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-full bg-black/80 px-2.5 py-1 text-xs text-white">
            <Clock size={11} /> {lesson.duration} min
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="mb-3 text-base font-semibold leading-snug text-foreground">
          {lesson.title}
        </h3>

        <div className="mb-3 flex flex-wrap gap-3 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <GraduationCap size={13} style={accentStyle} />{' '}
            {lesson.class_name ?? 'All Levels'}
          </span>
          <span className="inline-flex items-center gap-1">
            <BookOpen size={13} style={accentStyle} />{' '}
            {lesson.subject_name ?? 'General'}
          </span>
          <span className="inline-flex items-center gap-1">
            <User size={13} style={accentStyle} /> Tr.{' '}
            {lesson.teacher_name ?? 'Rays of Grace'}
          </span>
        </div>

        {lesson.content ? (
          <p className="mb-5 flex-1 text-sm leading-relaxed text-muted-foreground">
            {truncate(lesson.content, 150)}
          </p>
        ) : (
          <div className="mb-5 flex-1" />
        )}

        <div className="mb-5 flex items-center justify-between gap-2 whitespace-nowrap border-y border-border py-2.5 text-xs text-muted-foreground sm:gap-4 sm:text-sm">
          <span className="inline-flex shrink-0 items-center gap-1">
            <Eye size={13} className="shrink-0" style={accentStyle} />
            <span>{formatNumber(lesson.views)}</span>
            <span className="hidden sm:inline">
              view{lesson.views === 1 ? '' : 's'}
            </span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1">
            <Paperclip size={13} className="shrink-0" style={accentStyle} />
            <span>{lesson.materials_count}</span>
            <span className="hidden sm:inline">
              file{lesson.materials_count === 1 ? '' : 's'}
            </span>
          </span>

          <div className="relative shrink-0">
            {!bookmarked ? (
              <span
                aria-hidden="true"
                style={accentBadgeStyle}
                className="pointer-events-none absolute -top-7 left-1/2 z-10 inline-flex -translate-x-1/2 items-center rounded px-2 py-1 text-[11px] font-semibold leading-none shadow-sm"
              >
                {bookmarkHintLabel}
                <span
                  style={{ backgroundColor: 'var(--brand-accent)' }}
                  className="absolute -bottom-[3px] left-1/2 h-1.5 w-1.5 -translate-x-1/2 rotate-45"
                />
              </span>
            ) : null}
            <button
              type="button"
              onClick={handleBookmark}
              disabled={busy}
              aria-label={bookmarkButtonLabel}
              title={bookmarkButtonLabel}
              className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-xs text-muted-foreground transition hover:bg-muted/70 hover:text-foreground disabled:opacity-50"
            >
              {busy ? (
                <Loader2 size={14} className="animate-spin" style={accentStyle} />
              ) : (
                <Bookmark
                  size={14}
                  style={accentStyle}
                  fill={bookmarked ? 'currentColor' : 'none'}
                />
              )}
              <span className="hidden sm:inline">{bookmarkButtonLabel}</span>
            </button>
          </div>

          <div className="relative shrink-0">
            <span
              aria-hidden="true"
              style={accentBadgeStyle}
              className="pointer-events-none absolute -top-7 left-1/2 z-10 inline-flex -translate-x-1/2 items-center rounded px-2 py-1 text-[11px] font-semibold leading-none shadow-sm"
            >
              {shareActionLabel}
              <span
                style={{ backgroundColor: 'var(--brand-accent)' }}
                className="absolute -bottom-[3px] left-1/2 h-1.5 w-1.5 -translate-x-1/2 rotate-45"
              />
            </span>
            <button
              type="button"
              onClick={handleShare}
              aria-label={`Share ${lesson.title}`}
              title={shareActionLabel}
              className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-xs text-muted-foreground transition hover:bg-muted/70 hover:text-foreground"
            >
              {copied ? (
                <Check size={14} style={{ color: 'var(--success-fg)' }} />
              ) : (
                <Share2 size={14} style={accentStyle} />
              )}
              <span className="hidden sm:inline">{shareActionLabel}</span>
            </button>
          </div>
        </div>

        <Link href={href} className="mt-auto">
          <Button className="w-full">
            <span>Start Learning</span> <ArrowRight size={14} />
          </Button>
        </Link>
      </div>
    </Card>
  )
}