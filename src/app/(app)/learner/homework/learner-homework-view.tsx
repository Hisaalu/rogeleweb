'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useSearchParams, usePathname } from 'next/navigation'
import { useRouter } from 'nextjs-toploader/app'
import { ClipboardList, Clock, Star, Search, X, ChevronLeft, ChevronRight } from 'lucide-react'
import type { Homework } from '@/types/homework'
import { PageHeader } from '@/components/layout/page-header'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  LearnerHomeworkCard,
  getHomeworkSubmissionStatus,
} from './components/learner-homework-card'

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
  const pending = homeworks.filter(
    (h) => getHomeworkSubmissionStatus(h) === 'pending',
  ).length
  const graded = homeworks.filter(
    (h) => getHomeworkSubmissionStatus(h) === 'graded',
  ).length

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
                <Button
                  type="submit"
                  disabled={isPending}
                  className="flex-1 sm:flex-none"
                >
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
            <Button
              variant={currentStatus === 'pending' ? 'primary' : 'ghost'}
              size="sm"
            >
              <Clock size={15} /> Pending
            </Button>
          </Link>
          <Link href={setStatus('graded')}>
            <Button
              variant={currentStatus === 'graded' ? 'primary' : 'ghost'}
              size="sm"
            >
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
                <h3 className="text-xl font-bold text-foreground">
                  No Homework Assigned
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  You don&apos;t have any homework at the moment. Check back
                  later!
                </p>
              </>
            )}
          </Card>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
              {homeworks.map((hw) => (
                <LearnerHomeworkCard key={hw.id} homework={hw} />
              ))}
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