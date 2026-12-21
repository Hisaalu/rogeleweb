export const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL ??
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  ''
).replace(/\/$/, '')

export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`
  return `${API_BASE}${normalized}`
}

export type PaymentProvider = 'mtn_momo' | 'airtel_money'

export interface AcademicTerm {
  id: number
  name: string
  sort_order: number
  is_active: boolean
}

export interface ResourceCategory {
  id: number
  slug: string
  name: string
  price_ugx: number
  sort_order: number
  is_active: boolean
}

export interface AcademicResource {
  id: number
  title: string
  description?: string | null
  category_id: number
  category_name: string
  category_slug: string
  price_ugx: number
  class_id: number
  class_name: string
  term_id: number
  term_name: string
  subject_id: number
  subject_name: string
  file_name: string
  file_mime: string
  file_size_bytes: number
  has_preview: boolean
  is_published: boolean
}

export interface CategoryGroup {
  category_id: number
  category_slug: string
  category_name: string
  price_ugx: number
  sort_order: number
  resources: AcademicResource[]
}

export interface OrderItem {
  resource_id: number
  title: string
  file_name: string
  file_mime: string
  category_name: string
  class_name: string
  term_name: string
  subject_name: string
  unit_price_ugx: number
  download_url: string
}

export interface OrderStatus {
  order_ref: string
  provider: string
  status: 'pending' | 'paid' | 'failed' | 'cancelled' | 'expired' | string
  total_ugx: number
  access_token?: string
  paid_at?: string | null
  expires_at: string
  items: OrderItem[]
}

export interface DownloadProgressState {
  resourceId: number
  title: string
  fileName: string
  status: 'pending' | 'downloading' | 'completed' | 'failed'
  error?: string
}

export interface BulkUploadMetaInput {
  title: string
  description?: string
  category_id: number
  class_id: number
  term_id: number
  subject_id: number
  is_published: boolean
}

export interface BulkUploadItemInput {
  file: File
  meta: BulkUploadMetaInput
}

export interface UpdateResourcePayload {
  title?: string
  description?: string | null
  category_id?: number
  class_id?: number
  term_id?: number
  subject_id?: number
  is_published?: boolean
}

export interface PaginatedResourcesResponse {
  data: AcademicResource[]
  meta?: {
    page: number
    per_page: number
    total: number
    last_page: number
  }
}

function unwrapArray<T>(json: unknown): T[] {
  if (Array.isArray(json)) return json as T[]
  if (json && typeof json === 'object' && Array.isArray((json as { data?: unknown }).data)) {
    return (json as { data: T[] }).data
  }
  return []
}

async function parseError(res: Response, fallback: string): Promise<string> {
  try {
    const data = await res.json()
    if (typeof data?.error === 'string') return data.error
    if (typeof data?.error?.message === 'string') return data.error.message
    if (typeof data?.message === 'string') return data.message
  } catch {
  }
  return `${fallback} (${res.status})`
}

function authHeaders(bearerToken: string, extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { ...(extra ?? {}) }
  if (bearerToken) {
    headers.Authorization = `Bearer ${bearerToken}`
  }
  return headers
}

export async function fetchAcademicTerms(activeOnly = true): Promise<AcademicTerm[]> {
  const qs = activeOnly ? '?active_only=true' : '?active_only=false'
  const res = await fetch(apiUrl(`/api/v1/resources/terms${qs}`), { cache: 'no-store' })
  if (!res.ok) throw new Error(await parseError(res, 'Failed to load academic terms'))
  return unwrapArray<AcademicTerm>(await res.json())
}

export async function fetchResourceCategories(activeOnly = true): Promise<ResourceCategory[]> {
  const qs = activeOnly ? '?active_only=true' : '?active_only=false'
  const res = await fetch(apiUrl(`/api/v1/resources/categories${qs}`), { cache: 'no-store' })
  if (!res.ok) throw new Error(await parseError(res, 'Failed to load resource categories'))
  return unwrapArray<ResourceCategory>(await res.json())
}

export async function browseResources(params: {
  classId: number
  termId: number
  subjectId: number
}): Promise<CategoryGroup[]> {
  const qs = new URLSearchParams({
    class_id: String(params.classId),
    term_id: String(params.termId),
    subject_id: String(params.subjectId),
  })
  const res = await fetch(apiUrl(`/api/v1/resources/browse?${qs.toString()}`), {
    cache: 'no-store',
  })
  if (!res.ok) throw new Error(await parseError(res, 'Failed to browse resources'))
  return unwrapArray<CategoryGroup>(await res.json())
}

export function getResourcePreviewUrl(resourceId: number): string {
  return apiUrl(`/api/v1/resources/${resourceId}/preview`)
}

export async function checkoutResources(payload: {
  resource_ids: number[]
  provider: PaymentProvider
  phone: string
  guest_name?: string
  guest_email?: string
}): Promise<OrderStatus> {
  const res = await fetch(apiUrl('/api/v1/resources/checkout'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(await parseError(res, 'Checkout failed'))
  return (await res.json()) as OrderStatus
}

export async function fetchOrderStatus(
  orderRef: string,
  opts?: { token?: string; bearerToken?: string },
): Promise<OrderStatus> {
  const qs = opts?.token ? `?token=${encodeURIComponent(opts.token)}` : ''
  const headers: Record<string, string> = {}
  if (opts?.bearerToken) headers.Authorization = `Bearer ${opts.bearerToken}`

  const res = await fetch(
    apiUrl(`/api/v1/resources/orders/${encodeURIComponent(orderRef)}/status${qs}`),
    { headers, cache: 'no-store' },
  )
  if (!res.ok) throw new Error(await parseError(res, 'Failed to fetch order status'))
  return (await res.json()) as OrderStatus
}

export async function retryOrderPayment(
  orderRef: string,
  opts?: { token?: string; bearerToken?: string },
): Promise<OrderStatus> {
  const qs = opts?.token ? `?token=${encodeURIComponent(opts.token)}` : ''
  const headers: Record<string, string> = {}
  if (opts?.bearerToken) headers.Authorization = `Bearer ${opts.bearerToken}`

  const res = await fetch(
    apiUrl(`/api/v1/resources/orders/${encodeURIComponent(orderRef)}/retry${qs}`),
    { method: 'POST', headers },
  )
  if (!res.ok) throw new Error(await parseError(res, 'Retry payment failed'))
  return (await res.json()) as OrderStatus
}

export async function runSequentialDownloads(
  items: OrderItem[],
  onProgress: (
    resourceId: number,
    status: DownloadProgressState['status'],
    error?: string,
  ) => void,
): Promise<void> {
  for (const item of items) {
    if (!item.download_url) {
      onProgress(item.resource_id, 'failed', 'Missing download URL')
      continue
    }
    onProgress(item.resource_id, 'downloading')
    try {
      const url = item.download_url.startsWith('http')
        ? item.download_url
        : apiUrl(item.download_url)
      const res = await fetch(url, { cache: 'no-store' })
      if (!res.ok) {
        throw new Error(await parseError(res, 'Download failed'))
      }
      const blob = await res.blob()
      const objectUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = item.file_name || `resource-${item.resource_id}`
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1500)
      onProgress(item.resource_id, 'completed')
    } catch (err) {
      onProgress(
        item.resource_id,
        'failed',
        err instanceof Error ? err.message : 'Download failed',
      )
    }
  }
}

export async function bulkUploadResources(
  items: BulkUploadItemInput[],
  bearerToken: string,
): Promise<AcademicResource[]> {
  const form = new FormData()
  items.forEach((item, index) => {
    form.append(`meta_${index}`, JSON.stringify(item.meta))
    form.append('files', item.file, item.file.name)
  })

  const res = await fetch(apiUrl('/api/v1/teacher/resources/bulk'), {
    method: 'POST',
    headers: authHeaders(bearerToken),
    body: form,
  })
  if (!res.ok) throw new Error(await parseError(res, 'Bulk upload failed'))
  return unwrapArray<AcademicResource>(await res.json())
}

export async function fetchTeacherResources(
  bearerToken: string,
  params?: { page?: number; perPage?: number; q?: string },
): Promise<PaginatedResourcesResponse> {
  const qs = new URLSearchParams()
  if (params?.page) qs.set('page', String(params.page))
  if (params?.perPage) qs.set('per_page', String(params.perPage))
  if (params?.q?.trim()) qs.set('q', params.q.trim())
  const suffix = qs.toString() ? `?${qs.toString()}` : ''

  const res = await fetch(apiUrl(`/api/v1/teacher/resources${suffix}`), {
    headers: authHeaders(bearerToken),
    cache: 'no-store',
  })
  if (!res.ok) throw new Error(await parseError(res, 'Failed to load resources'))
  const json = (await res.json()) as PaginatedResourcesResponse
  return {
    data: Array.isArray(json?.data) ? json.data : [],
    meta: json?.meta,
  }
}

export async function fetchTeacherPurchases(bearerToken: string): Promise<OrderStatus[]> {
  const res = await fetch(apiUrl('/api/v1/teacher/resources/purchases'), {
    headers: authHeaders(bearerToken),
    cache: 'no-store',
  })
  if (!res.ok) throw new Error(await parseError(res, 'Failed to load orders'))
  return unwrapArray<OrderStatus>(await res.json())
}

export async function updateTeacherResource(
  resourceId: number,
  payload: UpdateResourcePayload,
  bearerToken: string,
): Promise<AcademicResource> {
  const res = await fetch(apiUrl(`/api/v1/teacher/resources/${resourceId}`), {
    method: 'PATCH',
    headers: authHeaders(bearerToken, { 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(await parseError(res, 'Failed to update resource'))
  return (await res.json()) as AcademicResource
}

export async function replaceTeacherResourceFile(
  resourceId: number,
  file: File,
  bearerToken: string,
): Promise<AcademicResource> {
  const form = new FormData()
  form.append('file', file, file.name)

  const res = await fetch(apiUrl(`/api/v1/teacher/resources/${resourceId}/file`), {
    method: 'POST',
    headers: authHeaders(bearerToken),
    body: form,
  })
  if (!res.ok) throw new Error(await parseError(res, 'Failed to replace file'))
  return (await res.json()) as AcademicResource
}

export async function setTeacherResourcePublished(
  resourceId: number,
  published: boolean,
  bearerToken: string,
): Promise<AcademicResource> {
  const res = await fetch(apiUrl(`/api/v1/teacher/resources/${resourceId}/publish`), {
    method: 'POST',
    headers: authHeaders(bearerToken, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ published }),
  })
  if (!res.ok) throw new Error(await parseError(res, 'Failed to update publish status'))
  return (await res.json()) as AcademicResource
}

export async function deleteTeacherResource(
  resourceId: number,
  bearerToken: string,
): Promise<void> {
  const res = await fetch(apiUrl(`/api/v1/teacher/resources/${resourceId}`), {
    method: 'DELETE',
    headers: authHeaders(bearerToken),
  })
  if (!res.ok) throw new Error(await parseError(res, 'Failed to delete resource'))
}