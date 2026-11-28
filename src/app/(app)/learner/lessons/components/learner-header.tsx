'use client'

import Link from 'next/link'
import { Bookmark } from 'lucide-react'

export function LearnerHeader({ bookmarkCount }: { bookmarkCount: number }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl font-bold sm:text-3xl">
          <span>Lessons</span>
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Explore lessons
        </p>
      </div>

      <Link
        href="/learner/bookmarks"
        data-bookmark-count={bookmarkCount}
        className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-muted/60"
      >
        <Bookmark className="size-3.5 shrink-0" aria-hidden="true" />
        <span>Library</span>
      </Link>
    </div>
  )
}