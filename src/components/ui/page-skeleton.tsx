import { cn } from '@/lib/utils'

export function PageSkeleton({
  variant = 'grid',
  className,
}: {
  variant?:
    | 'grid'
    | 'list'
    | 'dashboard'
    | 'subscription'
    | 'analytics'
    | 'lessons'
    | 'lesson-detail'
    | 'quizzes'
    | 'quiz-take'
    | 'quiz-result'
    | 'homework'
    | 'homework-detail'
    | 'bookmarks'
    | 'profile'
    | 'settings'
  className?: string
}) {
  return (
    <div
      className={cn(
        'mx-auto max-w-7xl animate-pulse space-y-6 px-4 py-6 sm:px-6 sm:py-8',
        className,
      )}
    >
      {variant === 'settings' ? (
        <div className="mx-auto max-w-3xl space-y-6 sm:space-y-8">
          <div className="space-y-5 rounded-2xl border border-border bg-card p-5 sm:p-8">
            <div className="h-7 w-44 rounded-md border-b border-border bg-muted pb-4" />

            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="space-y-2">
                <div className="h-4 w-32 rounded bg-muted/70" />
                <div className="h-10 w-full rounded-md bg-muted" />
              </div>
            ))}

            <div className="flex justify-end pt-2">
              <div className="h-10 w-36 rounded-md bg-muted" />
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-border bg-card p-5 sm:p-8">
            <div className="h-7 w-40 rounded-md border-b border-border bg-muted pb-4" />
            <div className="divide-y divide-border">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="flex items-center justify-between py-3.5">
                  <div className="h-4 w-32 rounded bg-muted" />
                  <div className="h-4 w-4 rounded bg-muted/60" />
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-border bg-card p-5 sm:p-8">
            <div className="h-7 w-40 rounded-md border-b border-border bg-muted pb-4" />
            <div className="flex flex-col justify-between gap-4 rounded-md border border-border bg-muted/30 p-5 sm:flex-row sm:items-center">
              <div className="space-y-2">
                <div className="h-5 w-32 rounded bg-muted" />
                <div className="h-4 w-64 rounded bg-muted/60" />
              </div>
              <div className="h-10 w-36 shrink-0 rounded-md bg-muted" />
            </div>
          </div>
        </div>
      ) : variant === 'profile' ? (
        <div className="mx-auto max-w-6xl space-y-6 sm:space-y-8">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[350px_1fr] lg:gap-8">
            <div className="space-y-6 rounded-2xl border border-border bg-card p-5 sm:p-8">
              <div className="flex flex-col items-center space-y-3 text-center">
                <div className="h-32 w-32 rounded-full bg-muted sm:h-[150px] sm:w-[150px]" />
                <div className="h-6 w-40 rounded-md bg-muted" />
                <div className="h-4 w-28 rounded-md bg-muted/60" />
                <div className="h-7 w-44 rounded-full bg-muted/70" />
              </div>

              <div className="space-y-3 border-t border-border pt-6">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-3 p-2.5 sm:p-3">
                    <div className="h-9 w-9 shrink-0 rounded-md bg-muted sm:h-10 sm:w-10" />
                    <div className="space-y-1.5">
                      <div className="h-3 w-20 rounded bg-muted/60" />
                      <div className="h-4 w-28 rounded bg-muted" />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-6 rounded-2xl border border-border bg-card p-5 sm:p-8 lg:p-10">
              <div className="h-7 w-56 rounded-md border-b border-border bg-muted pb-4" />

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6">
                <div className="space-y-2">
                  <div className="h-4 w-24 rounded bg-muted/70" />
                  <div className="h-10 w-full rounded-md bg-muted" />
                </div>
                <div className="space-y-2">
                  <div className="h-4 w-24 rounded bg-muted/70" />
                  <div className="h-10 w-full rounded-md bg-muted" />
                </div>
              </div>

              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="space-y-2">
                  <div className="h-4 w-28 rounded bg-muted/70" />
                  <div className="h-10 w-full rounded-md bg-muted" />
                </div>
              ))}

              <div className="flex justify-end border-t border-border pt-5 sm:pt-6">
                <div className="h-10 w-32 rounded-md bg-muted" />
              </div>
            </div>
          </div>
        </div>
      ) : variant === 'bookmarks' ? (
        <div className="mx-auto max-w-7xl space-y-6">
          <div className="flex flex-col items-center space-y-1.5">
            <div className="h-7 w-28 rounded-lg bg-muted sm:h-9 sm:w-36" />
            <div className="h-4 w-44 rounded-md bg-muted/60" />
          </div>

          <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:flex-row">
            <div className="h-10 flex-1 rounded-lg bg-muted" />
            <div className="h-10 w-full rounded-lg bg-muted sm:w-48" />
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="flex h-64 flex-col justify-between rounded-2xl border border-border bg-card p-5"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="h-5 w-24 rounded-full bg-muted" />
                    <div className="h-5 w-16 rounded-full bg-muted/70" />
                  </div>
                  <div className="h-6 w-4/5 rounded-md bg-muted" />
                  <div className="h-4 w-full rounded bg-muted/60" />
                  <div className="h-4 w-2/3 rounded bg-muted/60" />
                </div>
                <div className="flex items-center justify-between border-t border-border pt-3">
                  <div className="h-4 w-28 rounded bg-muted/70" />
                  <div className="h-8 w-20 rounded-md bg-muted" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : variant === 'homework' ? (
        <div className="mx-auto max-w-7xl space-y-6">
          <div className="flex flex-col items-center space-y-1.5">
            <div className="h-8 w-36 rounded-lg bg-muted sm:h-9" />
            <div className="h-4 w-52 rounded-md bg-muted/60" />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
            <div className="h-20 rounded-xl border border-border bg-card p-4 sm:h-24 sm:p-5" />
            <div className="h-20 rounded-xl border border-border bg-card p-4 sm:h-24 sm:p-5" />
            <div className="col-span-2 h-20 rounded-xl border border-border bg-card p-4 sm:h-24 sm:p-5 lg:col-span-1" />
          </div>

          <div className="flex flex-wrap gap-2 rounded-md border border-border bg-card p-1.5 sm:w-fit">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-8 w-20 rounded-md bg-muted" />
            ))}
          </div>

          <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3 sm:flex-row sm:p-4">
            <div className="h-10 flex-1 rounded-lg bg-muted" />
            <div className="h-10 w-24 rounded-lg bg-muted/80" />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="flex h-60 flex-col justify-between rounded-xl border border-border bg-card p-4 sm:p-5"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="h-5 w-3/5 rounded bg-muted" />
                    <div className="h-5 w-16 rounded-full bg-muted/70" />
                  </div>
                  <div className="flex gap-3">
                    <div className="h-3.5 w-20 rounded bg-muted/60" />
                    <div className="h-3.5 w-28 rounded bg-muted/60" />
                  </div>
                  <div className="h-4 w-full rounded bg-muted/60" />
                  <div className="h-4 w-4/5 rounded bg-muted/60" />
                </div>
                <div className="h-10 w-full rounded-md bg-muted" />
              </div>
            ))}
          </div>
        </div>
      ) : variant === 'homework-detail' ? (
        <div className="mx-auto max-w-4xl space-y-6">
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="space-y-4 border-b border-border p-4 sm:p-6 md:p-8">
              <div className="h-6 w-44 rounded bg-muted" />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-16 rounded-xl bg-muted/60" />
                ))}
              </div>
            </div>

            <div className="space-y-3 border-b border-border p-4 sm:p-6 md:p-8">
              <div className="h-6 w-32 rounded bg-muted" />
              <div className="h-24 w-full rounded-xl bg-muted/60" />
            </div>

            <div className="space-y-4 bg-muted/30 p-4 sm:p-6 md:p-8">
              <div className="h-6 w-44 rounded bg-muted" />
              <div className="h-28 w-full rounded-xl bg-muted/70" />
              <div className="h-28 w-full rounded-xl border-2 border-dashed border-border bg-muted/40" />
              <div className="h-10 w-full rounded-md bg-muted" />
            </div>
          </div>
        </div>
      ) : variant === 'quizzes' ? (
        <div className="mx-auto max-w-6xl space-y-5 sm:space-y-6">
          <div className="flex flex-col items-center space-y-2">
            <div className="h-7 w-44 rounded-lg bg-muted sm:h-9 sm:w-56" />
            <div className="h-4 w-56 rounded-md bg-muted/60" />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="flex h-64 flex-col justify-between rounded-2xl border border-border bg-card p-4 sm:p-5"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex gap-1.5">
                      <div className="h-5 w-20 rounded-md bg-muted" />
                      <div className="h-5 w-16 rounded-md bg-muted/70" />
                    </div>
                    <div className="h-4 w-20 rounded bg-muted/60" />
                  </div>
                  <div className="h-6 w-4/5 rounded-md bg-muted" />
                  <div className="h-4 w-full rounded bg-muted/60" />
                  <div className="flex flex-wrap gap-3 pt-1">
                    {Array.from({ length: 4 }).map((__, j) => (
                      <div key={j} className="h-3.5 w-14 rounded bg-muted/60" />
                    ))}
                  </div>
                </div>
                <div className="h-10 w-full rounded-md bg-muted" />
              </div>
            ))}
          </div>
        </div>
      ) : variant === 'quiz-take' ? (
        <div className="mx-auto max-w-3xl space-y-6 pt-12 sm:pt-16">
          <div className="space-y-4 rounded-2xl border border-border bg-card p-6">
            <div className="mx-auto h-7 w-56 rounded-lg bg-muted" />
            <div className="h-16 w-full rounded-md bg-muted/60" />
          </div>

          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="space-y-4 rounded-2xl border border-border bg-card p-6"
              >
                <div className="h-3.5 w-28 rounded bg-muted/70" />
                <div className="h-5 w-4/5 rounded bg-muted" />
                <div className="space-y-2.5">
                  {Array.from({ length: 4 }).map((__, j) => (
                    <div key={j} className="h-12 w-full rounded-md bg-muted/50" />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : variant === 'quiz-result' ? (
        <div className="mx-auto max-w-4xl space-y-6">
          <div className="flex flex-col items-center space-y-5 rounded-2xl border border-border bg-card p-8 sm:p-12">
            <div className="h-20 w-20 rounded-full bg-muted" />
            <div className="h-6 w-36 rounded-full bg-muted/70" />
            <div className="h-8 w-52 rounded-lg bg-muted" />
            <div className="h-40 w-40 rounded-full bg-muted/60" />
            <div className="grid w-full grid-cols-3 gap-4 border-t border-border pt-6">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="mx-auto h-12 w-20 rounded-lg bg-muted/70" />
              ))}
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-border bg-card p-6 sm:p-8">
            <div className="h-6 w-48 rounded bg-muted" />
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="h-44 w-full rounded-md bg-muted/50" />
            ))}
          </div>
        </div>
      ) : variant === 'lessons' ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="h-8 w-52 rounded-lg bg-muted sm:h-9 sm:w-64" />
              <div className="h-4 w-60 rounded-md bg-muted/60" />
            </div>
            <div className="h-10 w-32 rounded-full bg-muted" />
          </div>

          <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:flex-row">
            <div className="h-10 flex-1 rounded-lg bg-muted" />
            <div className="h-10 w-full rounded-lg bg-muted sm:w-48" />
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="flex h-64 flex-col justify-between rounded-2xl border border-border bg-card p-5"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="h-5 w-24 rounded-full bg-muted" />
                    <div className="h-5 w-16 rounded-full bg-muted/70" />
                  </div>
                  <div className="h-6 w-4/5 rounded-md bg-muted" />
                  <div className="h-4 w-full rounded bg-muted/60" />
                  <div className="h-4 w-2/3 rounded bg-muted/60" />
                </div>
                <div className="flex items-center justify-between border-t border-border pt-3">
                  <div className="h-4 w-28 rounded bg-muted/70" />
                  <div className="h-8 w-20 rounded-md bg-muted" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : variant === 'lesson-detail' ? (
        <div className="mx-auto max-w-4xl space-y-5 sm:space-y-6">
          <div className="rounded-2xl border border-border bg-card p-4 sm:p-6">
            <div className="h-7 w-3/4 rounded-lg bg-muted sm:h-8" />
            <div className="mt-3 flex flex-wrap gap-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-4 w-24 rounded bg-muted/70" />
              ))}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-border pt-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-4 w-16 rounded bg-muted/60" />
              ))}
            </div>
          </div>

          <div className="aspect-video w-full rounded-2xl border border-border bg-card" />

          <div className="space-y-3 rounded-2xl border border-border bg-card p-4 sm:p-6">
            <div className="h-4 w-32 rounded bg-muted" />
            <div className="h-4 w-full rounded bg-muted/60" />
            <div className="h-4 w-full rounded bg-muted/60" />
            <div className="h-4 w-5/6 rounded bg-muted/60" />
          </div>

          <div className="space-y-3 rounded-2xl border border-border bg-card p-4 sm:p-6">
            <div className="h-5 w-44 rounded bg-muted" />
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="h-14 w-full rounded-md bg-muted/60" />
            ))}
          </div>
        </div>
      ) : variant === 'analytics' ? (
        <div className="mx-auto max-w-6xl space-y-6">
          <div className="flex flex-col items-center space-y-2">
            <div className="h-8 w-36 rounded-lg bg-muted sm:h-9" />
            <div className="h-4 w-48 rounded-md bg-muted/60" />
          </div>

          <div className="flex flex-col items-center justify-between gap-4 rounded-xl border border-border bg-card p-5 sm:flex-row sm:p-7">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <div className="h-7 w-48 rounded-full bg-muted" />
              <div className="h-6 w-24 rounded-full bg-muted/70" />
            </div>
            <div className="hidden h-9 w-24 rounded-md bg-muted sm:block" />
          </div>

          <div className="h-12 w-full rounded-xl border border-border bg-card" />

          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-24 rounded-xl border border-border bg-card" />
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-24 rounded-xl border border-border bg-card" />
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
            <div className="h-72 rounded-xl border border-border bg-card" />
            <div className="h-72 rounded-xl border border-border bg-card" />
          </div>

          <div className="h-64 rounded-xl border border-border bg-card" />
          <div className="h-52 rounded-xl border border-border bg-card" />
          <div className="h-44 rounded-xl border border-border bg-card" />
        </div>
      ) : variant === 'subscription' ? (
        <div className="mx-auto max-w-6xl space-y-6 sm:py-4">
          <div className="mx-auto h-8 w-56 rounded-lg bg-muted sm:h-9 sm:w-72" />
          <div className="h-16 w-full rounded-lg bg-muted/80" />
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 md:gap-6 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="flex h-[380px] flex-col justify-between rounded-2xl border border-border bg-card p-6"
              >
                <div className="space-y-3">
                  <div className="h-14 w-14 rounded-lg bg-muted" />
                  <div className="h-6 w-32 rounded-md bg-muted" />
                  <div className="h-4 w-48 rounded-md bg-muted/60" />
                  <div className="h-9 w-36 rounded-md bg-muted" />
                </div>
                <div className="space-y-2.5">
                  {Array.from({ length: 4 }).map((__, j) => (
                    <div key={j} className="h-4 w-full rounded bg-muted/60" />
                  ))}
                </div>
                <div className="h-10 w-full rounded-md bg-muted" />
              </div>
            ))}
          </div>
          <div className="h-48 w-full rounded-2xl border border-border bg-card p-6">
            <div className="space-y-3">
              <div className="h-5 w-40 rounded bg-muted" />
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-10 w-full rounded-lg bg-muted/60" />
              ))}
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="space-y-3">
            <div className="h-8 w-48 rounded-lg bg-muted sm:h-10 sm:w-64" />
            <div className="h-4 w-64 rounded-lg bg-muted/60" />
          </div>

          {variant === 'dashboard' && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-24 rounded-2xl bg-muted" />
                ))}
              </div>
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div className="h-[340px] rounded-2xl bg-muted" />
                <div className="h-[340px] rounded-2xl bg-muted" />
              </div>
              <div className="h-[240px] rounded-2xl bg-muted" />
            </>
          )}

          {variant === 'grid' && (
            <>
              <div className="h-16 w-full rounded-2xl bg-muted" />
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-64 rounded-2xl bg-muted" />
                ))}
              </div>
            </>
          )}

          {variant === 'list' && (
            <div className="rounded-2xl border border-border bg-card p-4">
              <div className="space-y-4">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-4">
                    <div className="h-12 w-12 shrink-0 rounded-full bg-muted" />
                    <div className="h-6 flex-1 rounded-lg bg-muted" />
                    <div className="h-8 w-24 shrink-0 rounded-lg bg-muted" />
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
