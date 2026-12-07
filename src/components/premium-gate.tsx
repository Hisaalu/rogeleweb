'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Lock } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import type { AccessReason } from '@/lib/access'

export type GateContext = 'lesson' | 'quiz' | 'homework' | 'profile' | 'analytics'

interface GateCopy {
  title: string
  description: string
  upgradeLabel: string
  dismissLabel: string
}

type GateReason = 'trial' | Exclude<AccessReason, 'ok'>

const GATE_COPY: Record<GateContext, Record<GateReason, GateCopy>> = {
  lesson: {
    trial: {
      title: 'Unlock file downloads with Premium',
      description:
        'Only Premium subscribers can download files. Upgrade to continue.',
      upgradeLabel: 'Upgrade',
      dismissLabel: 'Maybe later',
    },
    trial_expired: {
      title: 'Unlock file downloads with Premium',
      description:
        'Only Premium subscribers can download files. Upgrade to continue.',
      upgradeLabel: 'Upgrade',
      dismissLabel: 'Maybe later',
    },
    no_plan: {
      title: 'Unlock file downloads with Premium',
      description:
        'Only Premium subscribers can download files. Upgrade to continue.',
      upgradeLabel: 'Upgrade',
      dismissLabel: 'Maybe later',
    },
  },
  quiz: {
    trial: {
      title: 'Unlock quizzes with Premium',
      description:
        'Only Premium subscribers can take quizzes and track their scores. Upgrade to continue.',
      upgradeLabel: 'Upgrade',
      dismissLabel: 'Maybe later',
    },
    trial_expired: {
      title: 'Unlock quizzes with Premium',
      description:
        'Only Premium subscribers can take quizzes and track their scores. Upgrade to continue.',
      upgradeLabel: 'Upgrade',
      dismissLabel: 'Maybe later',
    },
    no_plan: {
      title: 'Unlock quizzes with Premium',
      description:
        'Only Premium subscribers can take quizzes and track their scores. Upgrade to continue.',
      upgradeLabel: 'Upgrade',
      dismissLabel: 'Maybe later',
    },
  },
  homework: {
    trial: {
      title: 'Unlock files with Premium',
      description:
        'Only Premium subscribers can download files and submit homework. Upgrade to continue.',
      upgradeLabel: 'Upgrade',
      dismissLabel: 'Maybe later',
    },
    trial_expired: {
      title: 'Unlock files with Premium',
      description:
        'Only Premium subscribers can download files and submit homework. Upgrade to continue.',
      upgradeLabel: 'Upgrade',
      dismissLabel: 'Maybe later',
    },
    no_plan: {
      title: 'Unlock files with Premium',
      description:
        'Only Premium subscribers can download files and submit homework. Upgrade to continue.',
      upgradeLabel: 'Upgrade',
      dismissLabel: 'Maybe later',
    },
  },
  profile: {
    trial: {
      title: 'Unlock profile customization with Premium',
      description:
        'Upgrade to a premium plan to change your profile picture and personalize your account.',
      upgradeLabel: 'Upgrade',
      dismissLabel: 'Maybe later',
    },
    trial_expired: {
      title: 'Unlock profile customization with Premium',
      description:
        'Upgrade to a premium plan to change your profile picture and personalize your account.',
      upgradeLabel: 'Upgrade',
      dismissLabel: 'Maybe later',
    },
    no_plan: {
      title: 'Unlock profile customization with Premium',
      description:
        'Upgrade to a premium plan to change your profile picture and personalize your account.',
      upgradeLabel: 'Upgrade',
      dismissLabel: 'Maybe later',
    },
  },
  analytics: {
    trial: {
      title: 'Unlock your analytics with Premium',
      description:
        'Upgrade to see lessons, homework and quiz insights as well as personalised recommendations.',
      upgradeLabel: 'Upgrade',
      dismissLabel: 'Maybe later',
    },
    trial_expired: {
      title: 'Unlock your analytics with Premium',
      description:
        'Upgrade to see lessons, homework and quiz insights as well as personalised recommendations.',
      upgradeLabel: 'Upgrade',
      dismissLabel: 'Maybe later',
    },
    no_plan: {
      title: 'Unlock your analytics with Premium',
      description:
        'Only Premium subscribers can view learning analytics. Upgrade to see lessons, homework and quiz insights.',
      upgradeLabel: 'Upgrade',
      dismissLabel: 'Maybe later',
    },
  },
}

const FALLBACK_COPY: Record<GateReason, GateCopy> = {
  trial: {
    title: 'Unlock this content with Premium',
    description:
      'Only Premium subscribers have access to this content. Upgrade to continue.',
    upgradeLabel: 'Upgrade',
    dismissLabel: 'Maybe later',
  },
  trial_expired: {
    title: 'Unlock this content with Premium',
    description:
      'Only Premium subscribers have access to this content. Upgrade to continue.',
    upgradeLabel: 'Upgrade',
    dismissLabel: 'Maybe later',
  },
  no_plan: {
    title: 'Unlock this content with Premium',
    description:
      'Only Premium subscribers have access to this content. Upgrade to continue.',
    upgradeLabel: 'Upgrade',
    dismissLabel: 'Maybe later',
  },
}

export interface PremiumGateProps {
  open: boolean
  context: GateContext
  reason: GateReason
  upgradeHref?: string
  onDismiss?: () => void
  className?: string
}

export function PremiumGate({
  open,
  context,
  reason,
  upgradeHref = '/learner/subscription',
  onDismiss,
  className,
}: PremiumGateProps) {
  const [dismissed, setDismissed] = useState(false)

  const safeReason: GateReason =
    reason === 'trial' || reason === 'trial_expired' ? reason : 'no_plan'

  const copy = GATE_COPY[context]?.[safeReason] ?? FALLBACK_COPY[safeReason]

  const isOpen = open && !dismissed

  const handleDismiss = () => {
    setDismissed(true)
    onDismiss?.()
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(next) => {
        if (!next) handleDismiss()
      }}
    >
      <DialogContent
        hideClose
        overlayClassName="bg-background/60 backdrop-blur-sm"
        className={[
          'fixed left-0 right-0 bottom-0 top-auto translate-x-0 translate-y-0 w-full max-w-none rounded-t-2xl rounded-b-none border-x-0 border-b-0',
          'sm:left-1/2 sm:top-1/2 sm:right-auto sm:bottom-auto sm:-translate-x-1/2 sm:-translate-y-1/2',
          'sm:max-w-md sm:rounded-2xl sm:border',
          'max-h-[85vh] overflow-y-auto p-0',
          className ?? '',
        ].join(' ')}
      >
        <div className="flex flex-col gap-5 p-6">
          <div className="flex items-start gap-4">
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-warning-bg"
              aria-hidden
            >
              <Lock size={20} className="text-warning-fg" />
            </div>
            <div className="flex flex-col gap-1 pt-0.5">
              <DialogTitle className="text-lg font-bold text-foreground">
                {copy.title}
              </DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                {copy.description}
              </DialogDescription>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={handleDismiss}
              className="rounded-full px-5 py-2.5 text-sm font-semibold text-muted-foreground transition hover:bg-muted"
            >
              {copy.dismissLabel}
            </button>
            <Link
              href={upgradeHref}
              onClick={handleDismiss}
              className="flex items-center justify-center gap-2 rounded-full bg-brand-accent px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
            >
              {copy.upgradeLabel}
            </Link>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}