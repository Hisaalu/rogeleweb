import type { Metadata } from 'next'
import { fetchPublicSettings } from '@/lib/settings.server'
import { ResourcesBrowser } from '@/app/(marketing)/components/resources-browser'

export async function generateMetadata(): Promise<Metadata> {
  const settings = await fetchPublicSettings()
  const schoolName = settings['branding.school_name']?.trim() || 'ROGELE'
  return {
    title: `Academic Resources | ${schoolName}`,
    description:
      'Browse, preview, and purchase schemes of work, lesson notes, and academic resources by class, term, and subject.',
  }
}

export default async function PublicResourcesPage() {
  const settings = await fetchPublicSettings()
  const currency = settings['payments.currency']?.trim() || 'UGX'

  return (
    <div className="w-full">
      <section
        className="w-full py-14 sm:py-20"
        style={{ backgroundColor: 'var(--brand-primary)' }}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <span className="inline-block rounded-full bg-white/15 px-4 py-1.5 text-xs font-bold tracking-wider text-white">
            Digital Academic Resources
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
            Schemes, Lesson Notes &amp; Study Materials
          </h1>
          <p className="mt-4 max-w-2xl text-base text-white/90 sm:text-lg">
            Select a class, term, and subject to preview available documents and checkout securely with MTN Mobile Money or Airtel Money.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <ResourcesBrowser currency={currency} />
      </section>
    </div>
  )
}