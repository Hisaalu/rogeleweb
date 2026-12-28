import type { Metadata } from 'next'
import { getAccessToken } from '@/lib/auth'
import { AdminResourcesClient } from './admin-resources-client'

export const metadata: Metadata = {
  title: 'Resources/Research',
}

export const dynamic = 'force-dynamic'

export default async function AdminResourcesPage() {
  const token = (await getAccessToken()) ?? ''
  return <AdminResourcesClient initialToken={token} />
}