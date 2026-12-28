'use client'

import React, { useEffect, useMemo, useState, useTransition } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Calendar, Loader2 } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

const QUICK_RANGES = [
  { label: '7D', days: 7 },
  { label: '2W', days: 14 },
  { label: '4W', days: 28 },
  { label: '3M', days: 90 },
  { label: '1Y', days: 365 },
] as const

function isoDay(d: Date) {
  return d.toISOString().slice(0, 10)
}

function rangeFor(days: number) {
  const to = new Date()
  const from = new Date(to.getTime() - days * 86400000)
  return { from: isoDay(from), to: isoDay(to) }
}

function matchesRange(activeFrom: string, activeTo: string, days: number) {
  const r = rangeFor(days)
  return r.from === activeFrom && r.to === activeTo
}

export function DateFilterBar({ busy }: { busy: boolean }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [pending, startTransition] = useTransition()

  const currentFrom = searchParams.get('from') ?? ''
  const currentTo = searchParams.get('to') ?? ''

  const [fromInput, setFromInput] = useState(currentFrom)
  const [toInput, setToInput] = useState(currentTo)

  useEffect(() => {
    setFromInput(currentFrom)
    setToInput(currentTo)
  }, [currentFrom, currentTo])

  const activeDays = useMemo(() => {
    for (const r of QUICK_RANGES) {
      if (matchesRange(currentFrom, currentTo, r.days)) return r.days
    }
    return null
  }, [currentFrom, currentTo])

  const navigate = (from: string, to: string) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set('from', from)
    params.set('to', to)
    startTransition(() => {
      router.replace(`?${params.toString()}`, { scroll: false })
    })
  }

  const isLoading = busy || pending

  return (
    <Card className="p-3.5 sm:p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-end sm:gap-3">
          <div className="min-w-0 space-y-1.5">
            <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Calendar size={12} className="shrink-0" /> From
            </label>
            <Input
              type="date"
              value={fromInput}
              max={toInput || undefined}
              onChange={(e) => setFromInput(e.target.value)}
              onBlur={() => {
                if (fromInput && toInput && fromInput !== currentFrom) {
                  navigate(fromInput, toInput)
                }
              }}
              className="w-full min-w-0 text-xs sm:w-auto sm:text-sm"
            />
          </div>
          <div className="min-w-0 space-y-1.5">
            <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Calendar size={12} className="shrink-0" /> To
            </label>
            <Input
              type="date"
              value={toInput}
              min={fromInput || undefined}
              onChange={(e) => setToInput(e.target.value)}
              onBlur={() => {
                if (fromInput && toInput && toInput !== currentTo) {
                  navigate(fromInput, toInput)
                }
              }}
              className="w-full min-w-0 text-xs sm:w-auto sm:text-sm"
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 sm:ml-auto sm:justify-end">
          <div className="flex flex-wrap gap-1">
            {QUICK_RANGES.map((r) => {
              const isActive = activeDays === r.days
              return (
                <button
                  key={r.label}
                  type="button"
                  onClick={() => {
                    const { from, to } = rangeFor(r.days)
                    navigate(from, to)
                  }}
                  className={cn(
                    'rounded-sm border px-2.5 py-1.5 text-xs font-medium transition sm:px-3',
                    isActive
                      ? 'border-brand-accent bg-brand-accent/10 text-brand-accent'
                      : 'border-border bg-card text-foreground hover:border-brand-accent',
                  )}
                  aria-pressed={isActive}
                >
                  {r.label}
                </button>
              )
            })}
          </div>
          {isLoading && (
            <Loader2 size={16} className="shrink-0 animate-spin text-muted-foreground" />
          )}
        </div>
      </div>
    </Card>
  )
}