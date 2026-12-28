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

export interface ClassOption {
  id: number
  name: string
}

export interface SubjectOption {
  id: number
  name: string
  class_id?: number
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

interface CacheEntry<T> {
  value: T
  expiresAt: number
}

const memoryCache = new Map<string, CacheEntry<unknown>>()
const inflightRequests = new Map<string, Promise<unknown>>()

async function cachedFetchJson<T>(
  key: string,
  url: string,
  ttlMs: number,
  init?: RequestInit,
): Promise<T> {
  const now = Date.now()
  const hit = memoryCache.get(key) as CacheEntry<T> | undefined
  if (hit && hit.expiresAt > now) {
    return hit.value
  }

  const inflight = inflightRequests.get(key) as Promise<T> | undefined
  if (inflight) {
    return inflight
  }

  const promise = (async () => {
    const res = await fetch(url, init)
    if (!res.ok) {
      throw new Error(await parseError(res, 'Request failed'))
    }
    const data = (await res.json()) as T
    memoryCache.set(key, { value: data, expiresAt: Date.now() + ttlMs })
    return data
  })().finally(() => {
    inflightRequests.delete(key)
  })

  inflightRequests.set(key, promise)
  return promise
}

export function invalidateResourceCache(prefix?: string): void {
  if (!prefix) {
    memoryCache.clear()
    return
  }
  for (const key of memoryCache.keys()) {
    if (key.startsWith(prefix)) {
      memoryCache.delete(key)
    }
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
    // ignore non-JSON error body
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

export async function fetchPublicClasses(): Promise<ClassOption[]> {
  const json = await cachedFetchJson<unknown>(
    'meta:classes',
    apiUrl('/api/v1/config/classes'),
    10 * 60_000,
  )
  return unwrapArray<ClassOption>(json)
}

export async function fetchSubjectsForClass(classId?: number): Promise<SubjectOption[]> {
  const key = classId ? `meta:subjects:${classId}` : 'meta:subjects:all'
  const qs = classId ? `?class_id=${encodeURIComponent(String(classId))}` : ''
  const json = await cachedFetchJson<unknown>(
    key,
    apiUrl(`/api/v1/resources/subjects${qs}`),
    10 * 60_000,
  )
  const list = unwrapArray<SubjectOption>(json)
  if (!classId) return list
  return list.filter(
    (s) => s.class_id !== undefined && s.class_id !== null && Number(s.class_id) === classId,
  )
}

export async function fetchAcademicTerms(activeOnly = true): Promise<AcademicTerm[]> {
  const key = `meta:terms:${activeOnly ? 'active' : 'all'}`
  const qs = activeOnly ? '?active_only=true' : '?active_only=false'
  const json = await cachedFetchJson<unknown>(
    key,
    apiUrl(`/api/v1/resources/terms${qs}`),
    10 * 60_000,
  )
  return unwrapArray<AcademicTerm>(json)
}

export async function fetchResourceCategories(activeOnly = true): Promise<ResourceCategory[]> {
  const key = `meta:categories:${activeOnly ? 'active' : 'all'}`
  const qs = activeOnly ? '?active_only=true' : '?active_only=false'
  const json = await cachedFetchJson<unknown>(
    key,
    apiUrl(`/api/v1/resources/categories${qs}`),
    10 * 60_000,
  )
  return unwrapArray<ResourceCategory>(json)
}

export async function fetchPublishedCatalog(params?: {
  page?: number
  perPage?: number
  classId?: number
  termId?: number
  subjectId?: number
  categoryId?: number
  q?: string
}): Promise<PaginatedResourcesResponse> {
  const qs = new URLSearchParams()
  if (params?.page) qs.set('page', String(params.page))
  if (params?.perPage) qs.set('per_page', String(params.perPage))
  if (params?.classId) qs.set('class_id', String(params.classId))
  if (params?.termId) qs.set('term_id', String(params.termId))
  if (params?.subjectId) qs.set('subject_id', String(params.subjectId))
  if (params?.categoryId) qs.set('category_id', String(params.categoryId))
  if (params?.q?.trim()) qs.set('q', params.q.trim())

  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  const key = `catalog:${suffix}`
  const json = await cachedFetchJson<unknown>(
    key,
    apiUrl(`/api/v1/resources/catalog${suffix}`),
    60_000,
  )

  if (Array.isArray(json)) {
    return { data: json as AcademicResource[] }
  }
  const paged = json as PaginatedResourcesResponse
  return {
    data: Array.isArray(paged?.data) ? paged.data : [],
    meta: paged?.meta,
  }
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

export function getResourcePreviewUrl(id: number): string {
  if (typeof window !== 'undefined') {
    return `/api/resources/${encodeURIComponent(String(id))}/preview`
  }
  const base = (process.env.NEXT_PUBLIC_API_URL ?? '').replace(/\/$/, '')
  return `${base}/api/v1/resources/${encodeURIComponent(String(id))}/preview`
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
  invalidateResourceCache('catalog:')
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
  invalidateResourceCache('catalog:')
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
  invalidateResourceCache('catalog:')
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
  invalidateResourceCache('catalog:')
  return (await res.json()) as AcademicResource
}

export async function deleteTeacherResource(
  resourceId: number,
  bearerToken?: string,
): Promise<void> {
  const res = await fetch(apiUrl(`/api/v1/teacher/resources/${resourceId}`), {
    method: 'DELETE',
    headers: authHeaders(bearerToken ?? ''),
    credentials: 'include',
  })
  if (!res.ok) {
    throw new Error(await parseError(res, 'Delete failed'))
  }
  invalidateResourceCache('catalog:')
}

export interface UpsertResourceInput {
  id?: number
  title: string
  description?: string
  class_id: number
  term_id: number
  subject_id: number
  category_id: number
  price_ugx: number
  published?: boolean
  file?: File | null
}

export function getResourcePreviewPageUrl(id: number, page = 1): string {
  const safePage = Math.max(1, Math.floor(page))
  if (typeof window !== 'undefined') {
    return `/api/resources/${encodeURIComponent(String(id))}/preview-page?page=${safePage}`
  }
  const base = (process.env.NEXT_PUBLIC_API_URL ?? '').replace(/\/$/, '')
  return `${base}/api/v1/resources/${encodeURIComponent(String(id))}/preview-page?page=${safePage}`
}

export async function uploadTeacherResource(
  input: UpsertResourceInput,
): Promise<AcademicResource> {
  const formData = new FormData()
  formData.append('title', input.title.trim())
  formData.append('description', (input.description ?? '').trim())
  formData.append('class_id', String(input.class_id))
  formData.append('term_id', String(input.term_id))
  formData.append('subject_id', String(input.subject_id))
  formData.append('category_id', String(input.category_id))
  formData.append('price_ugx', String(input.price_ugx))
  formData.append('published', String(input.published ?? true))
  if (input.file) {
    formData.append('file', input.file)
  }

  const isUpdate = typeof input.id === 'number'
  const url = isUpdate
    ? apiUrl(`/api/v1/teacher/resources/${input.id}`)
    : apiUrl('/api/v1/teacher/resources')

  const res = await fetch(url, {
    method: isUpdate ? 'PATCH' : 'POST',
    credentials: 'include',
    body: formData,
  })

  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(text || `Upload failed (${res.status})`)
  }
  return (await res.json()) as AcademicResource
}

export interface CreateCategoryPayload {
  slug: string
  name: string
  price_ugx: number
  sort_order: number
  is_active?: boolean
}

export interface UpdateCategoryPayload {
  slug?: string
  name?: string
  price_ugx?: number
  sort_order?: number
  is_active?: boolean
}

export interface CreateTermPayload {
  name: string
  sort_order: number
  is_active?: boolean
}

export interface UpdateTermPayload {
  name?: string
  sort_order?: number
  is_active?: boolean
}

export async function fetchAllResourceCategories(): Promise<ResourceCategory[]> {
  const res = await fetch(apiUrl('/api/v1/resources/categories?all=true'), {
    cache: 'no-store',
  })
  if (!res.ok) throw new Error(await parseError(res, 'Failed to load categories'))
  return unwrapArray<ResourceCategory>(await res.json())
}

export async function fetchAllAcademicTerms(): Promise<AcademicTerm[]> {
  const res = await fetch(apiUrl('/api/v1/resources/terms?all=true'), {
    cache: 'no-store',
  })
  if (!res.ok) throw new Error(await parseError(res, 'Failed to load terms'))
  return unwrapArray<AcademicTerm>(await res.json())
}

export async function createResourceCategory(
  payload: CreateCategoryPayload,
  bearerToken: string,
): Promise<ResourceCategory> {
  const res = await fetch(apiUrl('/api/v1/admin/resources/categories'), {
    method: 'POST',
    headers: authHeaders(bearerToken, { 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(await parseError(res, 'Failed to create category'))
  invalidateResourceCache('meta:categories:')
  invalidateResourceCache('catalog:')
  return (await res.json()) as ResourceCategory
}

export async function updateResourceCategory(
  id: number,
  payload: UpdateCategoryPayload,
  bearerToken: string,
): Promise<ResourceCategory> {
  const res = await fetch(apiUrl(`/api/v1/admin/resources/categories/${id}`), {
    method: 'PATCH',
    headers: authHeaders(bearerToken, { 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(await parseError(res, 'Failed to update category'))
  invalidateResourceCache('meta:categories:')
  invalidateResourceCache('catalog:')
  return (await res.json()) as ResourceCategory
}

export async function createAcademicTerm(
  payload: CreateTermPayload,
  bearerToken: string,
): Promise<AcademicTerm> {
  const res = await fetch(apiUrl('/api/v1/admin/resources/terms'), {
    method: 'POST',
    headers: authHeaders(bearerToken, { 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(await parseError(res, 'Failed to create term'))
  invalidateResourceCache('meta:terms:')
  invalidateResourceCache('catalog:')
  return (await res.json()) as AcademicTerm
}

export async function updateAcademicTerm(
  id: number,
  payload: UpdateTermPayload,
  bearerToken: string,
): Promise<AcademicTerm> {
  const res = await fetch(apiUrl(`/api/v1/admin/resources/terms/${id}`), {
    method: 'PATCH',
    headers: authHeaders(bearerToken, { 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(await parseError(res, 'Failed to update term'))
  invalidateResourceCache('meta:terms:')
  invalidateResourceCache('catalog:')
  return (await res.json()) as AcademicTerm
}

export async function fetchAdminResources(
  bearerToken: string,
  params?: { page?: number; perPage?: number; q?: string },
): Promise<PaginatedResourcesResponse> {
  const qs = new URLSearchParams()
  if (params?.page) qs.set('page', String(params.page))
  if (params?.perPage) qs.set('per_page', String(params.perPage))
  if (params?.q?.trim()) qs.set('q', params.q.trim())
  const suffix = qs.toString() ? `?${qs.toString()}` : ''

  const res = await fetch(apiUrl(`/api/v1/admin/resources${suffix}`), {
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

export async function deleteResourceCategory(
  id: number,
  bearerToken: string,
): Promise<void> {
  const res = await fetch(apiUrl(`/api/v1/admin/resources/categories/${id}`), {
    method: 'DELETE',
    headers: authHeaders(bearerToken),
  })
  if (!res.ok) throw new Error(await parseError(res, 'Failed to delete category'))
  invalidateResourceCache('meta:categories:')
  invalidateResourceCache('catalog:')
}

export async function deleteAcademicTerm(
  id: number,
  bearerToken: string,
): Promise<void> {
  const res = await fetch(apiUrl(`/api/v1/admin/resources/terms/${id}`), {
    method: 'DELETE',
    headers: authHeaders(bearerToken),
  })
  if (!res.ok) throw new Error(await parseError(res, 'Failed to delete term'))
  invalidateResourceCache('meta:terms:')
  invalidateResourceCache('catalog:')
}