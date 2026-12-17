'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'nextjs-toploader/app'
import type { Payment, Subscription, SubscriptionPlan } from '@/types/subscription'
import { PageHeader } from '@/components/layout/page-header'
import { PlanCard } from './plan-card'
import { PaymentModal } from './payment-modal'
import { PaymentHistory } from './payment-history'
import { ActiveBanner } from './active-banner'
import { useToast } from '@/components/ui/toast-provider'
import { Card } from '@/components/ui/card'

function tierForPlan(plan: SubscriptionPlan): 'monthly' | 'termly' | 'yearly' {
  const lower = plan.name.toLowerCase()
  if (lower === 'monthly' || lower === 'termly' || lower === 'yearly') {
    return lower
  }
  if (plan.duration_days <= 31) return 'monthly'
  if (plan.duration_days <= 100) return 'termly'
  return 'yearly'
}

function matchesSubscriptionPlan(
  plan: SubscriptionPlan,
  planType: string | null | undefined,
): boolean {
  if (!planType) return false
  const normalized = planType.toLowerCase()
  return (
    String(plan.id) === planType ||
    plan.name.toLowerCase() === normalized ||
    tierForPlan(plan) === normalized
  )
}

export function SubscriptionView({
  plans,
  subscription,
  payments,
}: {
  plans: SubscriptionPlan[]
  subscription: Subscription | null
  payments: Payment[]
}) {
  const router = useRouter()
  const { showToast } = useToast()
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlan | null>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const carouselRef = useRef<HTMLDivElement>(null)
  const cardRefs = useRef<(HTMLDivElement | null)[]>([])

  const orderedPlans = useMemo(() => {
    return [...plans].sort((a, b) => a.price - b.price || a.duration_days - b.duration_days)
  }, [plans])

  const recommendedIndex = useMemo(() => {
    if (orderedPlans.length < 2) return -1
    return Math.floor(orderedPlans.length / 2)
  }, [orderedPlans])

  const recommendedId = recommendedIndex >= 0 ? orderedPlans[recommendedIndex].id : null

  const hasActiveSubscription = subscription?.status === 'active'

  const currentPlanIndex = orderedPlans.findIndex((p) =>
    matchesSubscriptionPlan(p, subscription?.plan_type),
  )

  useEffect(() => {
    if (orderedPlans.length === 0) return
    const initial =
      hasActiveSubscription && currentPlanIndex >= 0 && currentPlanIndex + 1 < orderedPlans.length
        ? currentPlanIndex + 1
        : recommendedIndex >= 0
          ? recommendedIndex
          : 0

    setActiveIndex(initial)
    requestAnimationFrame(() => {
      const container = carouselRef.current
      const card = cardRefs.current[initial]
      if (container && card) {
        container.scrollTo({
          left: card.offsetLeft - container.offsetLeft,
          behavior: 'auto',
        })
      }
    })
  }, [orderedPlans.length, hasActiveSubscription, currentPlanIndex, recommendedIndex])

  function selectMobilePlan(index: number) {
    setActiveIndex(index)
    const container = carouselRef.current
    const card = cardRefs.current[index]
    if (container && card) {
      container.scrollTo({
        left: card.offsetLeft - container.offsetLeft,
        behavior: 'smooth',
      })
    }
  }

  function handleCarouselScroll() {
    const container = carouselRef.current
    if (!container) return
    const scrollCenter = container.scrollLeft + container.clientWidth / 2
    let closest = 0
    let minDistance = Infinity
    cardRefs.current.forEach((el, idx) => {
      if (!el) return
      const cardCenter = el.offsetLeft - container.offsetLeft + el.offsetWidth / 2
      const dist = Math.abs(scrollCenter - cardCenter)
      if (dist < minDistance) {
        minDistance = dist
        closest = idx
      }
    })
    if (closest !== activeIndex) {
      setActiveIndex(closest)
    }
  }

  function handleSuccess() {
    setSelectedPlan(null)
    showToast('Payment confirmed! Your subscription is now active.', 'success', {
      title: 'Subscription active',
    })
    router.refresh()
  }

  return (
    <>
      <PageHeader
        title="Pay to access everything"
        fallbackHref="/learner/dashboard"
      />

      <div className="mx-auto max-w-6xl space-y-6 px-3 py-6 sm:px-4 sm:py-10">
        {hasActiveSubscription && subscription && (
          <ActiveBanner
            subscription={subscription}
            plans={orderedPlans}
            onUpgrade={(plan) => setSelectedPlan(plan)}
          />
        )}

        {orderedPlans.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="text-sm text-muted-foreground">
              No subscription plans are available right now. Please check back later.
            </p>
          </Card>
        ) : (
          <div id="plans" className="space-y-4">
            {orderedPlans.length > 1 && (
              <div className="md:hidden">
                <div
                  role="tablist"
                  aria-label="Subscription plans"
                  className="grid px-1"
                  style={{ gridTemplateColumns: `repeat(${orderedPlans.length}, minmax(0, 1fr))` }}
                >
                  {orderedPlans.map((plan, index) => {
                    const selected = index === activeIndex
                    const isRecommended = plan.id === recommendedId
                    return (
                      <button
                        key={plan.id}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => selectMobilePlan(index)}
                        className={`relative flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-semibold transition-all ${
                          selected
                            ? 'text-foreground'
                            : 'text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        <span className="relative inline-flex items-center pb-1">
                          <span className="truncate">{plan.name}</span>
                          {selected && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute bottom-0 h-[2px] rounded-full bg-current"
                              style={{ left: '-30%', right: '-30%' }}
                            />
                          )}
                        </span>
                        {isRecommended && (
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full"
                            style={{ backgroundColor: 'var(--brand-primary)' }}
                            aria-label="Most popular"
                          />
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            <div
              ref={carouselRef}
              onScroll={handleCarouselScroll}
              className="-mx-3 flex snap-x snap-mandatory gap-4 overflow-x-auto px-3 pb-2 pt-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:hidden"
            >
              {orderedPlans.map((plan, index) => {
                const isCurrentPlan =
                  hasActiveSubscription &&
                  matchesSubscriptionPlan(plan, subscription?.plan_type)

                const isUpgrade =
                  hasActiveSubscription && currentPlanIndex >= 0 && index > currentPlanIndex
                const showButton = !hasActiveSubscription || isUpgrade

                return (
                  <div
                    key={plan.id}
                    ref={(el) => {
                      cardRefs.current[index] = el
                    }}
                    className="w-[88%] max-w-sm shrink-0 snap-center first:ml-auto last:mr-auto"
                  >
                    <PlanCard
                      plan={plan}
                      allPlans={orderedPlans}
                      recommended={plan.id === recommendedId}
                      isCurrentPlan={isCurrentPlan}
                      showButton={showButton}
                      buttonLabel={isUpgrade ? `Upgrade to ${plan.name}` : 'Select Plan'}
                      onSelect={() => setSelectedPlan(plan)}
                    />
                  </div>
                )
              })}
            </div>

            {orderedPlans.length > 1 && (
              <div className="flex items-center justify-center gap-1.5 md:hidden">
                {orderedPlans.map((plan, index) => {
                  const selected = index === activeIndex
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      aria-label={`View ${plan.name} plan`}
                      onClick={() => selectMobilePlan(index)}
                      className={`h-1.5 rounded-full transition-all ${
                        selected ? 'w-5' : 'w-1.5 bg-border'
                      }`}
                      style={selected ? { backgroundColor: 'var(--brand-primary)' } : undefined}
                    />
                  )
                })}
              </div>
            )}

            <div className="hidden pt-2 md:grid md:grid-cols-2 md:gap-6 lg:grid-cols-3">
              {orderedPlans.map((plan, index) => {
                const isCurrentPlan =
                  hasActiveSubscription &&
                  matchesSubscriptionPlan(plan, subscription?.plan_type)

                const isUpgrade =
                  hasActiveSubscription && currentPlanIndex >= 0 && index > currentPlanIndex
                const showButton = !hasActiveSubscription || isUpgrade

                return (
                  <PlanCard
                    key={plan.id}
                    plan={plan}
                    allPlans={orderedPlans}
                    recommended={plan.id === recommendedId}
                    isCurrentPlan={isCurrentPlan}
                    showButton={showButton}
                    buttonLabel={isUpgrade ? `Upgrade to ${plan.name}` : 'Select Plan'}
                    onSelect={() => setSelectedPlan(plan)}
                  />
                )
              })}
            </div>
          </div>
        )}

        {payments.length > 0 && <PaymentHistory payments={payments} plans={orderedPlans} />}

        {selectedPlan && (
          <PaymentModal
            plan={selectedPlan}
            onClose={() => setSelectedPlan(null)}
            onSuccess={handleSuccess}
          />
        )}
      </div>
    </>
  )
}