'use client'

import { useEffect, useState } from 'react'
import {
  BookOpen,
  Bookmark,
  Calendar,
  Check,
  Clock,
  Download,
  Eye,
  FileText,
  GraduationCap,
  Loader2,
  Paperclip,
  Pencil,
  Share2,
} from 'lucide-react'
import { getYoutubeId, formatNumber, formatDate } from '@/lib/utils'
import { toggleLessonBookmarkClient } from '@/lib/lessons.client'
import { formatFileSize, materialDownloadUrl } from '@/lib/materials'
import { PageHeader } from '@/components/layout/page-header'
import { useToast } from '@/components/ui/toast-provider'
import { PremiumGate } from '@/components/premium-gate'
import { Card } from '@/components/ui/card'
import { Avatar } from '@/components/ui/avatar'
import type { Lesson, LessonMaterial } from '@/types/lesson'

const accentIcon = { color: 'var(--brand-accent)' } as const
const downloadBadgeBg = {
  backgroundColor: 'color-mix(in srgb, var(--brand-accent) 10%, transparent)',
} as const

function getInitials(name?: string | null) {
  if (!name) return 'RG'
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return `${parts[0]?.[0] ?? ''}${parts[1]?.[0] ?? ''}`.toUpperCase() || 'RG'
}

function isRealEdit(createdAt: string, updatedAt?: string | null): boolean {
  if (!updatedAt) return false
  const created = new Date(createdAt).getTime()
  const updated = new Date(updatedAt).getTime()
  if (!Number.isFinite(created) || !Number.isFinite(updated)) return false
  return updated - created > 5000
}

export function LearnerLessonDetail({
  lesson,
  materials,
  gateReason,
}: {
  lesson: Lesson
  materials: LessonMaterial[]
  gateReason: 'trial_expired' | 'no_plan' | null
}) {
  const { showToast } = useToast()
  const [bookmarked, setBookmarked] = useState(lesson.is_bookmarked)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [gateOpen, setGateOpen] = useState(false)

  useEffect(() => {
    setBookmarked(lesson.is_bookmarked)
  }, [lesson.is_bookmarked, lesson.id])

  const youtubeId = getYoutubeId(lesson.video_url)
  const edited = isRealEdit(lesson.created_at, lesson.updated_at)
  const canDownload = gateReason === null
  const teacherName = lesson.teacher_name?.trim() || 'Rays of Grace'
  const teacherLabel = `Tr. ${teacherName}`
  const shareSummary = `${lesson.title} by ${teacherLabel}`

  const bookmarkButtonLabel = bookmarked ? 'Saved' : 'Save'
  const shareActionLabel = copied ? 'Copied' : 'Share'

  async function handleBookmark() {
    if (busy) return
    setBusy(true)
    try {
      const res = await toggleLessonBookmarkClient(lesson.id)
      setBookmarked(res.bookmarked)
      showToast(
        res.bookmarked ? 'Added to Library' : 'Removed from your Library',
        res.bookmarked ? 'success' : 'info',
      )
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Could not update Library'
      showToast(message, 'error', { title: 'Action failed' })
    } finally {
      setBusy(false)
    }
  }

  async function handleShare() {
    const shareUrl =
      typeof window !== 'undefined'
        ? new URL(`/learner/lessons/${lesson.id}`, window.location.origin).toString()
        : `/learner/lessons/${lesson.id}`

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: shareSummary,
          text: shareSummary,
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
        await navigator.clipboard.writeText(`${shareSummary} — ${shareUrl}`)
        setCopied(true)
        showToast('Lesson info and link copied to clipboard!', 'success')
        setTimeout(() => setCopied(false), 2000)
      } else {
        showToast(`${shareSummary} — ${shareUrl}`, 'info', { title: 'Copy lesson link' })
      }
    } catch {
      showToast('Could not share lesson link!', 'error')
    }
  }

  function handleDownloadClick(e: React.MouseEvent) {
    if (!canDownload) {
      e.preventDefault()
      setGateOpen(true)
    }
  }

  const headerAction = (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={handleBookmark}
        disabled={busy}
        aria-label={bookmarkButtonLabel}
        title={bookmarkButtonLabel}
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-background/40 text-foreground ring-1 ring-inset ring-white/20 transition hover:bg-muted/80 disabled:opacity-50"
      >
        {busy ? (
          <Loader2
            size={16}
            className="animate-spin"
            style={bookmarked ? accentIcon : undefined}
          />
        ) : (
          <Bookmark
            size={16}
            style={bookmarked ? accentIcon : undefined}
            fill={bookmarked ? 'currentColor' : 'none'}
          />
        )}
      </button>

      <button
        type="button"
        onClick={handleShare}
        aria-label={`Share ${shareSummary}`}
        title={shareActionLabel}
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-background/40 text-foreground ring-1 ring-inset ring-white/20 transition hover:bg-muted/80"
      >
        {copied ? (
          <Check size={16} style={{ color: 'var(--success-fg)' }} />
        ) : (
          <Share2 size={16} />
        )}
      </button>
    </div>
  )

  return (
    <>
      <PageHeader
        title={lesson.title}
        fallbackHref="/learner/lessons"
        action={headerAction}
      />

      <div className="mx-auto max-w-4xl space-y-5 px-3 py-5 sm:space-y-6 sm:px-4 sm:py-8">
        <Card className="overflow-hidden p-0">
          <div className="border-b border-border p-4 sm:p-6">
            <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
              <div className="flex min-w-0 items-center gap-2.5 rounded-xl border border-border bg-muted/30 p-2.5 sm:gap-3 sm:p-4">
                <Avatar
                  size={34}
                  src={lesson.teacher_profile_photo}
                  fallback={getInitials(teacherName)}
                  className="h-8 w-8 shrink-0 sm:h-10 sm:w-10"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-semibold text-muted-foreground sm:text-[11px]">
                    Teacher
                  </p>
                  <p className="truncate text-xs font-medium text-foreground sm:text-sm">
                    {teacherLabel}
                  </p>
                </div>
              </div>

              <div className="flex min-w-0 items-center gap-2.5 rounded-xl border border-border bg-muted/30 p-2.5 sm:gap-3 sm:p-4">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-primary/10 text-brand-primary sm:h-10 sm:w-10">
                  <BookOpen size={15} className="sm:h-[18px] sm:w-[18px]" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-semibold text-muted-foreground sm:text-[11px]">
                    Subject
                  </p>
                  <p className="truncate text-xs font-medium text-foreground sm:text-sm">
                    {lesson.subject_name ?? 'General'}
                  </p>
                </div>
              </div>

              <div className="flex min-w-0 items-center gap-2.5 rounded-xl border border-border bg-muted/30 p-2.5 sm:gap-3 sm:p-4">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-primary/10 text-brand-primary sm:h-10 sm:w-10">
                  <GraduationCap size={15} className="sm:h-[18px] sm:w-[18px]" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-semibold text-muted-foreground sm:text-[11px]">
                    Class
                  </p>
                  <p className="truncate text-xs font-medium text-foreground sm:text-sm">
                    {lesson.class_name ?? 'All Levels'}
                  </p>
                </div>
              </div>

              <div className="flex min-w-0 items-center gap-2.5 rounded-xl border border-border bg-muted/30 p-2.5 sm:gap-3 sm:p-4">
                <div
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg sm:h-10 sm:w-10"
                  style={{
                    backgroundColor:
                      'color-mix(in srgb, var(--brand-accent) 10%, transparent)',
                    color: 'var(--brand-accent)',
                  }}
                >
                  <Calendar size={15} className="sm:h-[18px] sm:w-[18px]" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-semibold text-muted-foreground sm:text-[11px]">
                    Date created
                  </p>
                  <p className="truncate text-xs font-medium text-foreground sm:text-sm">
                    {formatDate(lesson.created_at)}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs text-muted-foreground sm:px-6 sm:text-sm">
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              <span className="inline-flex items-center gap-1.5">
                <Eye size={14} style={accentIcon} />
                <span>{formatNumber(lesson.views)}</span>
                <span className="hidden sm:inline">
                  view{lesson.views === 1 ? '' : 's'}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Paperclip size={14} style={accentIcon} />
                <span>{lesson.materials_count}</span>
                <span className="hidden sm:inline">
                  file{lesson.materials_count === 1 ? '' : 's'}
                </span>
              </span>
              {lesson.duration ? (
                <span className="inline-flex items-center gap-1.5">
                  <Clock size={14} style={accentIcon} />
                  {lesson.duration} min
                </span>
              ) : null}
            </div>

            {edited && lesson.updated_at ? (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-brand-accent">
                <Pencil size={13} />
                Updated {formatDate(lesson.updated_at)}
              </span>
            ) : null}
          </div>
        </Card>

        {youtubeId ? (
          <Card className="aspect-video overflow-hidden p-0">
            <iframe
              src={`https://www.youtube.com/embed/${youtubeId}`}
              title={lesson.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="h-full w-full"
              loading="lazy"
            />
          </Card>
        ) : null}

        {lesson.content ? (
          <Card className="p-4 sm:p-6">
            <h2 className="mb-3 text-xs font-semibold tracking-wide text-muted-foreground sm:text-sm">
              Lesson content
            </h2>
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
              {lesson.content}
            </p>
          </Card>
        ) : null}

        {materials.length > 0 ? (
          <Card className="p-4 sm:p-6">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground sm:text-base">
              <Paperclip size={16} style={accentIcon} />
              Downloadable materials
            </h2>
            <ul className="space-y-2">
              {materials.map((m) => {
                const href = materialDownloadUrl(m.file_path)
                const name = m.file_name ?? 'Unnamed file'
                return (
                  <li key={m.id}>
                    <a
                      href={canDownload ? href : undefined}
                      target="_blank"
                      rel="noopener noreferrer"
                      download
                      onClick={handleDownloadClick}
                      className="group flex flex-col gap-2 rounded-md border border-border bg-muted/40 p-3 text-sm transition hover:border-brand-accent hover:bg-muted sm:flex-row sm:items-center sm:gap-3 sm:p-3.5"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <FileText
                          size={18}
                          style={accentIcon}
                          className="shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium text-foreground">
                            {name}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {formatFileSize(m.file_size)}
                          </p>
                        </div>
                      </div>
                      <span
                        className="inline-flex items-center justify-center gap-1.5 self-stretch rounded-md px-3 py-1.5 text-xs font-semibold text-brand-accent transition group-hover:bg-brand-accent group-hover:text-white sm:self-auto"
                        style={downloadBadgeBg}
                      >
                        <Download size={13} />
                        Download
                      </span>
                    </a>
                  </li>
                )
              })}
            </ul>
          </Card>
        ) : null}

        {gateReason && (
          <PremiumGate
            open={gateOpen}
            context="lesson"
            reason={gateReason}
            onDismiss={() => setGateOpen(false)}
          />
        )}
      </div>
    </>
  )
}