import { cache } from 'react'
import type { Metadata } from 'next'
import { fetchPublicSettings } from '@/lib/settings.server'
import { ResourcesBrowser } from '@/app/(marketing)/components/resources-browser'

export const revalidate = 300

const getCachedPublicSettings = cache(async () => fetchPublicSettings())

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getCachedPublicSettings()
  const schoolName = settings['branding.school_name']?.trim() || 'School'
  return {
    title: `Schemes of work, lesson notes, holiday packages & past papers | ${schoolName}`,
    description: 'Select and checkout using MTN or Airtel Money.',
  }
}

export default async function PublicResourcesPage() {
  const settings = await getCachedPublicSettings()
  const currency = settings['payments.currency']?.trim() || 'UGX'

  return (
    <div className="w-full">
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <ResourcesBrowser currency={currency} />
      </section>
    </div>
  )
}