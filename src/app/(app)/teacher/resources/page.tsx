import type { Metadata } from 'next'
import { getAccessToken, getSessionUser } from '@/lib/auth'
import { TeacherResourcesClient } from './teacher-resources-client'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export const metadata: Metadata = {
  title: 'Resources',
}

export default async function TeacherResourcesPage() {
  const session = await getSessionUser()
  if (!session) return null

  const token = (await getAccessToken()) ?? ''

  return <TeacherResourcesClient initialToken={token} />
}