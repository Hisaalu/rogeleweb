import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { getHomePageData } from '@/lib/home.server'
import { fetchPublicSettings } from '@/lib/settings.server'
import { PlanCard } from '@/components/subscription/plan-card'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { FaqAccordion } from './components/faq-accordion'
import { FadeIn } from './components/fade-in'
import { AnimatedCounter } from './components/animated-counter'
import {
  ArrowRight,
  PlayCircle,
  UserPlus,
  GraduationCap,
  Rocket,
  BookOpen,
  Pencil,
  CheckCircle2,
} from 'lucide-react'

export const revalidate = 3600

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Quality Education',
    description: 'Join our innovative E-learning Environment. Interactive lessons, smart quizzes, and progress tracking.',
  }
}

const STEPS = [
  {
    icon: UserPlus,
    title: 'Create Account',
    body: 'Sign up for free and get access to our trial period.',
  },
  {
    icon: GraduationCap,
    title: 'Choose Your Class',
    body: 'Select your class and start exploring lessons and materials.',
  },
  {
    icon: Rocket,
    title: 'Start Learning',
    body: 'Access lessons, take quizzes, and track your progress.',
  },
] as const

const FEATURES = [
  {
    icon: BookOpen,
    title: 'Interactive Lessons',
    body: 'Engaging video lessons and downloadable materials.',
  },
  {
    icon: Pencil,
    title: 'Smart Quizzes',
    body: 'Automatically graded quizzes with instant feedback and analytics.',
  },
  {
    icon: CheckCircle2,
    title: 'Homework Support',
    body: 'Do and submit your homework through the system itself.',
  },
] as const

const eyebrowStyle = {
  backgroundColor: 'color-mix(in srgb, var(--brand-accent) 10%, transparent)',
  color: 'var(--brand-accent)',
} as const

export default async function HomePage() {
  const [data, settings] = await Promise.all([
    getHomePageData(),
    fetchPublicSettings(),
  ])

  const { plans, stats, classRange: range } = data

  const siteTitle = settings['site.browser_title']?.trim() || 'NexaT'
  const schoolName = settings['branding.school_name']?.trim() || 'NexaT'
  const tagline = settings['branding.tagline']?.trim() || 'NexaT'

  const classRange = `${range.first} to ${range.last}`

  const recommendedId =
    plans.length >= 2 ? plans[Math.floor(plans.length / 2)].id : null

  const faqs = [
    {
      q: 'How does the free trial work?',
      a: (
        <>
          When you{' '}
          <Link href="/register" className="font-semibold hover:underline" style={{ color: 'var(--brand-primary)' }}>
            sign up for a new account
          </Link>{' '}
          on {siteTitle}, you automatically receive complimentary full access to all features, including interactive lessons and quizzes.
        </>
      ),
    },
    {
      q: 'Can I switch subscription plans later?',
      a: (
        <>
          Yes, you can upgrade or change your plan at any time. Simply visit the{' '}
          <Link href="/learner/subscription" className="font-semibold hover:underline" style={{ color: 'var(--brand-primary)' }}>
            subscriptions page
          </Link>{' '}
          from your dashboard and select the plan that best fits your needs.
        </>
      ),
    },
    {
      q: `Can I access ${siteTitle} on mobile phones?`,
      a: `${siteTitle} is fully responsive and optimized for all web browsers, smartphones, tablets, and computers.`,
    },
    {
      q: 'Where can I find holiday packages, past papers, lesson notes and other documents?',
      a: (
        <>
          Find them on our {' '}
          <Link href="/resources" className="font-semibold hover:underline" style={{ color: 'var(--brand-primary)' }}>
            research and resource center
          </Link>{' '}
          page by searching for anything you need and download them for a small fee.
        </>
      ),
    },
    {
      q: 'How do parents and teachers track student progress?',
      a: (
        <>
          Our built-in{' '}
          <Link href="/login" className="font-semibold hover:underline" style={{ color: 'var(--brand-primary)' }}>
            analytics dashboard
          </Link>{' '}
          automatically records quiz scores, homework completion rates, and lesson activities.
        </>
      ),
    },
  ]

  return (
    <div className="flex w-full flex-col overflow-hidden">
      <section
        className="relative w-full overflow-hidden py-16 sm:py-24 lg:py-32"
        style={{ backgroundColor: 'var(--brand-primary)' }}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-2">
            <div className="flex flex-col items-start text-left">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-white/20 px-4 py-2 text-sm font-semibold text-white backdrop-blur-sm">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
                </span>
                Welcome to {siteTitle}
              </div>

              <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl">
                Knowledge Changing
                <span className="mt-2 block">
                  Lives Forever
                </span>
              </h1>

              <p className="mt-6 max-w-lg text-lg text-white/90">
                Join our innovative {schoolName} {tagline} from {classRange}.
                Interactive lessons, smart quizzes, and progress tracking all in one place.
              </p>

              <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:gap-4">
                <Link href="/register" className="w-full sm:w-auto">
                  <Button
                    size="lg"
                    className="w-full bg-white hover:bg-white/90"
                    style={{ color: 'var(--brand-primary)' }}
                  >
                    Start Free Trial <ArrowRight size={16} className="ml-2" />
                  </Button>
                </Link>
                <a
                  href="https://youtu.be/8DrZ80nR2o0?si=vx9QK7cux7TJ_gME"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto"
                >
                  <Button
                    variant="outline"
                    size="lg"
                    className="w-full border-white/40 bg-transparent text-white hover:bg-white/10"
                  >
                    <PlayCircle size={16} className="mr-2" /> See How It Works
                  </Button>
                </a>
              </div>

              <div className="mt-10 flex flex-wrap items-center gap-6 rounded-sm bg-white/10 p-5 backdrop-blur-sm sm:gap-10 sm:px-8">
                <Stat label="Students" value={stats.students} />
                <Divider />
                <Stat label="Teachers" value={stats.teachers} />
                <Divider />
                <Stat label="Lessons" value={stats.lessons} />
              </div>
            </div>

            <div className="flex justify-center lg:justify-end">
              <div className="relative rounded-sm bg-white/10 p-4 backdrop-blur-sm sm:p-8">
                <Image
                  src="/images/logo.jpg"
                  alt={`${schoolName} Logo`}
                  width={320}
                  height={320}
                  priority
                  className="h-auto w-full max-w-[280px] rounded-sm object-contain drop-shadow-2xl sm:max-w-[320px]"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="about" className="scroll-mt-20 bg-background py-20">
        <div className="mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
          <FadeIn>
            <span
              className="mb-4 inline-block rounded-full px-4 py-1.5 text-xs font-bold tracking-wider"
              style={eyebrowStyle}
            >
              Getting Started
            </span>
            <h2 className="text-3xl font-bold text-foreground sm:text-4xl">
              Start Learning in{' '}
              <span style={{ color: 'var(--brand-primary)' }}>3 Easy Steps</span>
            </h2>
          </FadeIn>

          <div className="mt-16 grid grid-cols-1 gap-8 sm:grid-cols-3">
            {STEPS.map((step, i) => {
              const Icon = step.icon
              return (
                <FadeIn key={step.title} delay={i * 150}>
                  <Card className="group flex h-full flex-col items-center p-8 transition-all duration-300 hover:-translate-y-2 hover:shadow-lg">
                    <div
                      className="mb-6 flex h-16 w-16 items-center justify-center rounded-full text-2xl font-bold text-white shadow-lg transition-transform duration-300 group-hover:scale-110"
                      style={{ backgroundColor: 'var(--brand-primary)' }}
                    >
                      {i + 1}
                    </div>
                    <Icon
                      size={32}
                      className="mb-4 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3"
                      style={{ color: 'var(--brand-accent)' }}
                    />
                    <h3 className="mb-2 text-xl font-bold text-foreground">{step.title}</h3>
                    <p className="text-center text-sm text-muted-foreground">{step.body}</p>
                  </Card>
                </FadeIn>
              )
            })}
          </div>
        </div>
      </section>

      <section className="bg-muted/30 py-20">
        <div className="mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
          <FadeIn>
            <span
              className="mb-4 inline-block rounded-full px-4 py-1.5 text-xs font-bold tracking-wider"
              style={eyebrowStyle}
            >
              Why {siteTitle}?
            </span>
            <h2 className="text-3xl font-bold text-foreground sm:text-4xl">
              Everything You Need For{' '}
              <span style={{ color: 'var(--brand-primary)' }}>Quality Education</span>
            </h2>
          </FadeIn>

          <div className="mt-16 grid grid-cols-1 gap-8 sm:grid-cols-3">
            {FEATURES.map((feature, i) => {
              const Icon = feature.icon
              return (
                <FadeIn key={feature.title} delay={i * 150}>
                  <Card className="group h-full p-8 text-center transition-all duration-300 hover:-translate-y-2 hover:border-brand-accent hover:shadow-lg">
                    <div
                      className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full transition-transform duration-300 group-hover:scale-110"
                      style={{
                        backgroundColor:
                          'color-mix(in srgb, var(--brand-accent) 10%, transparent)',
                        color: 'var(--brand-accent)',
                      }}
                    >
                      <Icon size={36} className="transition-transform duration-300 group-hover:rotate-6" />
                    </div>
                    <h3 className="mb-3 text-lg font-bold text-foreground">
                      {feature.title}
                    </h3>
                    <p className="text-sm text-muted-foreground">{feature.body}</p>
                  </Card>
                </FadeIn>
              )
            })}
          </div>
        </div>
      </section>

      <section id="pricing" className="scroll-mt-20 bg-background py-20">
        <div className="mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
          <FadeIn>
            <span
              className="mb-4 inline-block rounded-full px-4 py-1.5 text-xs font-bold tracking-wider"
              style={eyebrowStyle}
            >
              Pricing Plans
            </span>
            <h2 className="text-3xl font-bold text-foreground sm:text-4xl">
              One Subscription.{' '}
              <span style={{ color: 'var(--brand-primary)' }}>Access to everything</span>
            </h2>
          </FadeIn>

          {plans.length === 0 ? (
            <Card className="mx-auto mt-16 max-w-md p-8 text-center">
              <p className="text-sm font-semibold text-foreground">
                Plans are being updated
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                Pricing will be available shortly. Create a free account to get
                started in the meantime or login to view plans.
              </p>
              <Link href="/register" className="mt-6 inline-block">
                <Button>
                  Create Free Account <ArrowRight size={16} className="ml-2" />
                </Button>
              </Link>
            </Card>
          ) : (
            <div className="mt-16 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {plans.map((plan, i) => (
                <FadeIn key={plan.id} delay={i * 150}>
                  <PlanCard
                    plan={plan}
                    allPlans={plans}
                    recommended={plan.id === recommendedId}
                    href="/login"
                    buttonLabel="Get Started"
                  />
                </FadeIn>
              ))}
            </div>
          )}
        </div>
      </section>

      <section id="faqs" className="scroll-mt-20 bg-muted/30 py-20">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <FadeIn>
            <span
              className="mb-4 inline-block rounded-full px-4 py-1.5 text-xs font-bold tracking-wider"
              style={eyebrowStyle}
            >
              Got Questions?
            </span>
            <h2 className="text-3xl font-bold text-foreground sm:text-4xl">
              Frequently Asked{' '}
              <span style={{ color: 'var(--brand-primary)' }}>Questions</span>
            </h2>
          </FadeIn>

          <FaqAccordion faqs={faqs} />
        </div>
      </section>

      <section className="py-20" style={{ backgroundColor: 'var(--brand-primary)' }}>
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <FadeIn>
            <h2 className="text-3xl font-extrabold text-white sm:text-4xl">
              Ready to Start Learning?
            </h2>
            <p className="mt-4 text-lg text-white/90">
              Join thousands of students already learning on {siteTitle}.
            </p>
            <Link href="/register" className="mt-8 inline-block">
              <Button
                size="lg"
                className="bg-white transition-transform duration-300 hover:scale-105 hover:bg-white/90"
                style={{ color: 'var(--brand-primary)' }}
              >
                Create Free Account <ArrowRight size={16} className="ml-2" />
              </Button>
            </Link>
          </FadeIn>
        </div>
      </section>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col items-center">
      <span className="text-3xl font-extrabold text-white">
        <AnimatedCounter value={value} />
      </span>
      <span className="text-xs font-medium tracking-wider text-white/80">
        {label}
      </span>
    </div>
  )
}

function Divider() {
  return <div className="hidden h-10 w-px bg-white/20 sm:block" />
}