'use client'

import { forwardRef, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Download,
  Eye,
  FileText,
  Folder,
  FolderOpen,
  GraduationCap,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Share2,
  Trash2,
  X,
  type LucideIcon,
  type LucideProps,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PageSkeleton } from '@/components/ui/page-skeleton'
import { Select } from '@/components/ui/select'
import { useToast } from '@/components/ui/toast-provider'
import { cn } from '@/lib/utils'
import { ProtectedPreviewViewer } from './protected-preview-viewer'
import {
  checkoutResources,
  fetchAcademicTerms,
  fetchOrderStatus,
  fetchPublishedCatalog,
  fetchPublicClasses,
  fetchResourceCategories,
  fetchSubjectsForClass,
  retryOrderPayment,
  runSequentialDownloads,
  type AcademicResource,
  type AcademicTerm,
  type ClassOption,
  type DownloadProgressState,
  type OrderStatus,
  type PaymentProvider,
  type ResourceCategory,
  type SubjectOption,
} from '@/lib/resources.client'

interface FolderPath {
  classId: number | null
  termId: number | null
  categoryId: number | null
}

interface FolderBucket {
  id: number
  name: string
  items: AcademicResource[]
}

const ORDER_STORAGE_KEY = 'rogele.resources.active_order'
const TERMINAL_ORDER_STATUSES = new Set(['paid', 'failed', 'cancelled', 'expired'])
const RETRYABLE_ORDER_STATUSES = new Set(['failed', 'cancelled', 'expired'])

const CartCheckIcon = forwardRef<SVGSVGElement, LucideProps>(
  function CartCheckIcon({ className = 'h-3.5 w-3.5', ...props }, ref) {
    return (
      <svg
        ref={ref}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden="true"
        {...props}
      >
        <circle cx="8" cy="20" r="1.5" />
        <circle cx="17" cy="20" r="1.5" />
        <path d="M2.5 3.5h2.4l2.2 11.2a1.5 1.5 0 0 0 1.5 1.2h8.9a1.5 1.5 0 0 0 1.4-1.1L21 7.5H7.2" />
        <circle cx="16.5" cy="9.5" r="4.5" fill="currentColor" stroke="none" />
        <path
          d="m14.6 9.6 1.3 1.3 2.6-2.7"
          stroke="var(--background, #ffffff)"
          strokeWidth={1.8}
        />
      </svg>
    )
  },
)

function formatMoney(amount: number, currency: string): string {
  return `${currency} ${amount.toLocaleString()}`
}

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatFileCount(count: number): string {
  return `${count} ${count === 1 ? 'file' : 'files'}`
}

function getFileBadge(fileName: string, mime?: string): string {
  const ext = fileName.split('.').pop()?.toUpperCase()
  if (ext && ext.length <= 5) return ext
  if (mime?.includes('pdf')) return 'PDF'
  if (mime?.includes('word')) return 'DOC'
  return 'FILE'
}

function buildFolderBuckets<T extends { id: number; name: string }>(
  options: T[],
  resources: AcademicResource[],
  getId: (r: AcademicResource) => number,
  getName: (r: AcademicResource) => string,
  sortOrder?: Map<number, number>,
): FolderBucket[] {
  const map = new Map<number, FolderBucket>()
  for (const opt of options) {
    map.set(opt.id, { id: opt.id, name: opt.name, items: [] })
  }
  for (const r of resources) {
    const id = getId(r)
    const bucket = map.get(id)
    if (bucket) {
      bucket.items.push(r)
    } else {
      map.set(id, { id, name: getName(r), items: [r] })
    }
  }
  const buckets = Array.from(map.values())
  if (sortOrder) {
    return buckets.sort(
      (a, b) =>
        (sortOrder.get(a.id) ?? 999) - (sortOrder.get(b.id) ?? 999) ||
        a.name.localeCompare(b.name),
    )
  }
  return buckets.sort((a, b) => a.name.localeCompare(b.name))
}

function readStoredOrder(): { order_ref: string; access_token?: string } | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(ORDER_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { order_ref?: string; access_token?: string }
    if (!parsed.order_ref) return null
    return { order_ref: parsed.order_ref, access_token: parsed.access_token }
  } catch {
    return null
  }
}

function writeStoredOrder(order: OrderStatus | null) {
  if (typeof window === 'undefined') return
  try {
    if (!order) {
      window.sessionStorage.removeItem(ORDER_STORAGE_KEY)
      return
    }
    window.sessionStorage.setItem(
      ORDER_STORAGE_KEY,
      JSON.stringify({
        order_ref: order.order_ref,
        access_token: order.access_token,
      }),
    )
  } catch {
    // storage unavailable
  }
}

interface OrderStatusPanelProps {
  order: OrderStatus
  currency: string
  downloadQueue: Record<number, DownloadProgressState>
  submittingOrder: boolean
  onRetryPayment: () => void
  onRetryDownload: (resourceId: number) => void
  compact?: boolean
}

function OrderStatusPanel({
  order,
  currency,
  downloadQueue,
  submittingOrder,
  onRetryPayment,
  onRetryDownload,
  compact = false,
}: OrderStatusPanelProps) {
  const canRetry = RETRYABLE_ORDER_STATUSES.has(order.status)

  return (
    <div className="space-y-3 text-sm">
      <Card className={compact ? undefined : 'p-4'}>
        <CardContent className={compact ? 'space-y-2 py-4' : 'space-y-1 p-0'}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-foreground">{order.order_ref}</p>
            <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold uppercase">
              {order.status}
            </span>
          </div>
          <p className="text-muted-foreground">
            {formatMoney(order.total_ugx, currency)}
          </p>
        </CardContent>
      </Card>

      {order.status === 'pending' && (
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 size={15} className="animate-spin" />
          Pending approval
        </div>
      )}

      {canRetry && (
        <Button
          type="button"
          variant="primary"
          disabled={submittingOrder}
          onClick={onRetryPayment}
          className="w-full"
        >
          <RefreshCw size={15} />
          Retry
        </Button>
      )}

      {order.status === 'paid' && (
        <div className="space-y-2">
          {order.items.map((item) => {
            const st = downloadQueue[item.resource_id]
            return (
              <div
                key={item.resource_id}
                className="flex items-center justify-between rounded-md bg-muted px-3 py-2 text-xs"
              >
                <div className="min-w-0 pr-2">
                  <p className="truncate font-medium text-foreground">{item.title}</p>
                  <p className="text-muted-foreground">
                    {st?.status ?? 'pending'}
                    {st?.error ? ` · ${st.error}` : ''}
                  </p>
                </div>
                {st?.status === 'failed' && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => onRetryDownload(item.resource_id)}
                  >
                    <Download size={14} />
                  </Button>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export function ResourcesBrowser({ currency }: { currency: string }) {
  const { showToast } = useToast()

  const [tab, setTab] = useState<'browse' | 'cart'>('browse')
  const [classes, setClasses] = useState<ClassOption[]>([])
  const [terms, setTerms] = useState<AcademicTerm[]>([])
  const [subjectsByClass, setSubjectsByClass] = useState<Record<number, SubjectOption[]>>({})
  const [categories, setCategories] = useState<ResourceCategory[]>([])

  const [path, setPath] = useState<FolderPath>({
    classId: null,
    termId: null,
    categoryId: null,
  })
  const [subjectFilter, setSubjectFilter] = useState('')

  const [searchOpen, setSearchOpen] = useState(false)
  const [draftQuery, setDraftQuery] = useState('')
  const [appliedQuery, setAppliedQuery] = useState('')

  const [loadingFilters, setLoadingFilters] = useState(true)
  const [loadingBrowse, setLoadingBrowse] = useState(false)
  const [resources, setResources] = useState<AcademicResource[]>([])
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [previewTarget, setPreviewTarget] = useState<AcademicResource | null>(null)

  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [checkoutIds, setCheckoutIds] = useState<number[]>([])
  const [provider, setProvider] = useState<PaymentProvider>('mtn_momo')
  const [phone, setPhone] = useState('')
  const [guestName, setGuestName] = useState('')
  const [guestEmail, setGuestEmail] = useState('')
  const [submittingOrder, setSubmittingOrder] = useState(false)

  const [order, setOrder] = useState<OrderStatus | null>(null)
  const [paidResourceIds, setPaidResourceIds] = useState<Set<number>>(() => new Set())
  const [downloadQueue, setDownloadQueue] = useState<Record<number, DownloadProgressState>>({})

  const isDownloadingAllRef = useRef(false)
  const processedPaidOrderRef = useRef<string | null>(null)
  const lastCartToastRef = useRef<{ key: string; at: number }>({ key: '', at: 0 })
  const handledSharedResourceRef = useRef(false)

  useEffect(() => {
    let active = true
    async function loadCatalogue() {
      setLoadingFilters(true)
      setLoadingBrowse(true)
      try {
        const [classList, termsData, catsData, catalogResp, subjectsList] =
          await Promise.all([
            fetchPublicClasses(),
            fetchAcademicTerms(true),
            fetchResourceCategories(true),
            fetchPublishedCatalog(),
            fetchSubjectsForClass(),
          ])
        if (!active) return

        setClasses(classList)
        setTerms(termsData)
        setCategories(catsData)

        const byClass: Record<number, SubjectOption[]> = {}
        for (const c of classList) {
          const scoped = subjectsList.filter(
            (s) =>
              s.class_id === undefined ||
              s.class_id === null ||
              Number(s.class_id) === c.id,
          )
          byClass[c.id] = scoped.length > 0 ? scoped : subjectsList
        }
        setSubjectsByClass(byClass)

        const seen = new Set<number>()
        const collected: AcademicResource[] = []
        for (const item of catalogResp.data) {
          if (seen.has(item.id)) continue
          seen.add(item.id)
          collected.push(item)
        }
        setResources(collected)
      } catch (err) {
        if (active) {
          showToast(
            err instanceof Error ? err.message : 'Unable to load resources!',
            'error',
          )
        }
      } finally {
        if (active) {
          setLoadingFilters(false)
          setLoadingBrowse(false)
        }
      }
    }
    loadCatalogue()
    return () => {
      active = false
    }
  }, [showToast])

  useEffect(() => {
    if (loadingBrowse || handledSharedResourceRef.current) return
    if (typeof window === 'undefined') return

    const params = new URLSearchParams(window.location.search)
    const rawId = params.get('resource')
    if (!rawId) return

    handledSharedResourceRef.current = true
    const targetId = Number(rawId)
    if (!Number.isInteger(targetId) || targetId <= 0) return

    const match = resources.find((item) => item.id === targetId)
    if (!match) {
      showToast('Search for the shared file!')
      return
    }

    setTab('browse')
    setSearchOpen(false)
    setDraftQuery('')
    setAppliedQuery('')
    setSubjectFilter('')
    setPath({
      classId: match.class_id,
      termId: match.term_id,
      categoryId: match.category_id,
    })
    setPreviewTarget(match)
  }, [loadingBrowse, resources, showToast])

  const triggerSequentialDownloads = useCallback(async (paidOrder: OrderStatus) => {
    if (isDownloadingAllRef.current || paidOrder.items.length === 0) return
    if (processedPaidOrderRef.current === paidOrder.order_ref) return
    processedPaidOrderRef.current = paidOrder.order_ref
    isDownloadingAllRef.current = true

    setPaidResourceIds((prev) => {
      const next = new Set(prev)
      for (const item of paidOrder.items) next.add(item.resource_id)
      return next
    })

    const initial: Record<number, DownloadProgressState> = {}
    for (const item of paidOrder.items) {
      initial[item.resource_id] = {
        resourceId: item.resource_id,
        title: item.title,
        fileName: item.file_name,
        status: 'pending',
      }
    }
    setDownloadQueue(initial)

    try {
      await runSequentialDownloads(paidOrder.items, (resourceId, status, errMsg) => {
        setDownloadQueue((prev) => ({
          ...prev,
          [resourceId]: {
            ...(prev[resourceId] ?? {
              resourceId,
              title: String(resourceId),
              fileName: String(resourceId),
            }),
            status,
            error: errMsg,
          },
        }))
      })
    } finally {
      isDownloadingAllRef.current = false
    }
  }, [])

  useEffect(() => {
    const saved = readStoredOrder()
    if (!saved) return
    let active = true
    fetchOrderStatus(saved.order_ref, { token: saved.access_token })
      .then((restored) => {
        if (!active) return
        setOrder(restored)
        if (restored.status === 'paid') {
          setPaidResourceIds((prev) => {
            const next = new Set(prev)
            for (const item of restored.items) next.add(item.resource_id)
            return next
          })
        }
      })
      .catch(() => {
        writeStoredOrder(null)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!order) {
      writeStoredOrder(null)
      return
    }
    writeStoredOrder(order)
    if (order.status !== 'pending') return

    let cancelled = false
    let consecutiveErrors = 0

    const poll = async () => {
      if (cancelled) return
      try {
        const updated = await fetchOrderStatus(order.order_ref, {
          token: order.access_token,
        })
        if (cancelled) return
        consecutiveErrors = 0
        setOrder(updated)
        if (updated.status === 'paid') {
          await triggerSequentialDownloads(updated)
        }
      } catch {
        consecutiveErrors += 1
      }
    }

    const intervalMs = consecutiveErrors > 3 ? 8000 : 3500
    const timer = setInterval(poll, intervalMs)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [order, triggerSequentialDownloads])

  const resourceById = useMemo(() => {
    const map = new Map<number, AcademicResource>()
    for (const item of resources) map.set(item.id, item)
    return map
  }, [resources])

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds])

  const toggleSelect = useCallback(
    (id: number) => {
      const exists = selectedSet.has(id)
      const message = exists ? 'Removed from cart!' : 'Added to cart!'
      const toastKey = `${id}:${message}`
      const now = Date.now()

      setSelectedIds((prev) =>
        exists ? prev.filter((x) => x !== id) : [...prev, id],
      )

      if (
        lastCartToastRef.current.key === toastKey &&
        now - lastCartToastRef.current.at < 400
      ) {
        return
      }
      lastCartToastRef.current = { key: toastKey, at: now }
      showToast(message, 'success')
    },
    [selectedSet, showToast],
  )

  const handleShareResource = useCallback(
    async (item: AcademicResource) => {
      const shareUrl =
        typeof window !== 'undefined'
          ? `${window.location.origin}${window.location.pathname}?resource=${encodeURIComponent(String(item.id))}`
          : ''
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
          await navigator.share({
            title: item.title,
            text: `${item.title} (${item.class_name} · ${item.term_name} · ${item.subject_name})`,
            url: shareUrl,
          })
          return
        }
        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText && shareUrl) {
          await navigator.clipboard.writeText(shareUrl)
          showToast('Link copied to clipboard!', 'success')
          return
        }
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return
      }
      showToast('Unable to share resource link!', 'error')
    },
    [showToast],
  )

  const openCheckoutWithIds = useCallback((ids: number[]) => {
    const unique = Array.from(new Set(ids))
    if (unique.length === 0) return
    setOrder(null)
    processedPaidOrderRef.current = null
    setCheckoutIds(unique)
    setCheckoutOpen(true)
  }, [])

  const selectedItems = useMemo(
    () =>
      selectedIds
        .map((id) => resourceById.get(id))
        .filter((item): item is AcademicResource => Boolean(item)),
    [selectedIds, resourceById],
  )

  const checkoutItems = useMemo(
    () =>
      checkoutIds
        .map((id) => resourceById.get(id))
        .filter((item): item is AcademicResource => Boolean(item)),
    [checkoutIds, resourceById],
  )

  const totalUGX = useMemo(
    () => selectedItems.reduce((sum, item) => sum + item.price_ugx, 0),
    [selectedItems],
  )

  const checkoutTotalUGX = useMemo(
    () =>
      order
        ? order.total_ugx
        : checkoutItems.reduce((sum, item) => sum + item.price_ugx, 0),
    [order, checkoutItems],
  )

  const searchableResources = useMemo(
    () =>
      resources.map((item) => ({
        item,
        haystack: [
          item.title,
          item.file_name,
          item.category_name,
          item.class_name,
          item.term_name,
          item.subject_name,
          item.description ?? '',
        ]
          .join(' ')
          .toLowerCase(),
      })),
    [resources],
  )

  const hasActiveSearch = appliedQuery.trim().length > 0

  const searchMatches = useMemo(() => {
    if (!hasActiveSearch) return []
    const q = appliedQuery.trim().toLowerCase()
    const matches: AcademicResource[] = []
    for (const entry of searchableResources) {
      if (entry.haystack.includes(q)) matches.push(entry.item)
    }
    return matches
  }, [searchableResources, appliedQuery, hasActiveSearch])

  const termSortOrder = useMemo(
    () => new Map(terms.map((t) => [t.id, t.sort_order])),
    [terms],
  )
  const categorySortOrder = useMemo(
    () => new Map(categories.map((c) => [c.id, c.sort_order])),
    [categories],
  )

  const classFolders = useMemo(
    () =>
      buildFolderBuckets(
        classes,
        resources,
        (r) => r.class_id,
        (r) => r.class_name,
      ),
    [classes, resources],
  )

  const resourcesInClass = useMemo(
    () => (path.classId === null ? [] : resources.filter((r) => r.class_id === path.classId)),
    [resources, path.classId],
  )

  const termFolders = useMemo(
    () =>
      path.classId === null
        ? []
        : buildFolderBuckets(
            terms,
            resourcesInClass,
            (r) => r.term_id,
            (r) => r.term_name,
            termSortOrder,
          ),
    [terms, resourcesInClass, path.classId, termSortOrder],
  )

  const resourcesInTerm = useMemo(
    () => (path.termId === null ? [] : resourcesInClass.filter((r) => r.term_id === path.termId)),
    [resourcesInClass, path.termId],
  )

  const categoryFolders = useMemo(
    () =>
      path.termId === null
        ? []
        : buildFolderBuckets(
            categories,
            resourcesInTerm,
            (r) => r.category_id,
            (r) => r.category_name,
            categorySortOrder,
          ),
    [categories, resourcesInTerm, path.termId, categorySortOrder],
  )

  const filesInCategory = useMemo(() => {
    if (path.categoryId === null) return []
    return resourcesInTerm.filter((r) => {
      if (r.category_id !== path.categoryId) return false
      if (subjectFilter && String(r.subject_id) !== subjectFilter) return false
      return true
    })
  }, [resourcesInTerm, path.categoryId, subjectFilter])

  const subjectOptionsInCategory = useMemo(() => {
    if (path.categoryId === null) return []
    const map = new Map<number, string>()
    for (const s of subjectsByClass[path.classId ?? 0] ?? []) {
      map.set(s.id, s.name)
    }
    for (const r of resourcesInTerm) {
      if (r.category_id === path.categoryId) map.set(r.subject_id, r.subject_name)
    }
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [path.categoryId, path.classId, subjectsByClass, resourcesInTerm])

  const activeClass = classFolders.find((c) => c.id === path.classId)?.name ?? 'Class'
  const activeTerm = termFolders.find((t) => t.id === path.termId)?.name ?? 'Term'
  const activeCategory = categoryFolders.find((c) => c.id === path.categoryId)?.name ?? 'Folder'

  const goBack = () => {
    setSubjectFilter('')
    if (path.categoryId !== null) setPath({ ...path, categoryId: null })
    else if (path.termId !== null) setPath({ ...path, termId: null })
    else if (path.classId !== null) setPath({ classId: null, termId: null, categoryId: null })
  }

  const clearSearch = () => {
    setDraftQuery('')
    setAppliedQuery('')
  }

  async function handleCheckoutSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (checkoutIds.length === 0) return
    setSubmittingOrder(true)
    try {
      const created = await checkoutResources({
        resource_ids: checkoutIds,
        provider,
        phone: phone.trim(),
        guest_name: guestName.trim() || undefined,
        guest_email: guestEmail.trim() || undefined,
      })
      setOrder(created)
      const orderedSet = new Set(checkoutIds)
      setSelectedIds((prev) => prev.filter((id) => !orderedSet.has(id)))
      if (created.status === 'paid') {
        await triggerSequentialDownloads(created)
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Checkout failed!', 'error')
    } finally {
      setSubmittingOrder(false)
    }
  }

  async function handleRetryPayment() {
    if (!order) return
    setSubmittingOrder(true)
    try {
      processedPaidOrderRef.current = null
      const retried = await retryOrderPayment(order.order_ref, {
        token: order.access_token,
      })
      setOrder(retried)
      if (retried.status === 'paid') {
        await triggerSequentialDownloads(retried)
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Retry failed!', 'error')
    } finally {
      setSubmittingOrder(false)
    }
  }

  async function handleRetrySingleDownload(resourceId: number) {
    if (!order) return
    const item = order.items.find((i) => i.resource_id === resourceId)
    if (!item) return
    await runSequentialDownloads([item], (id, status, errMsg) => {
      setDownloadQueue((prev) => ({
        ...prev,
        [id]: { ...prev[id], status, error: errMsg },
      }))
    })
  }

  const renderFolders = (
    buckets: FolderBucket[],
    tone: 'primary' | 'accent' | 'muted',
    onSelect: (id: number) => void,
  ) => (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {buckets.map((bucket) => {
        const Icon = tone === 'primary' ? GraduationCap : tone === 'accent' ? Folder : Layers
        return (
          <button
            key={bucket.id}
            type="button"
            onClick={() => onSelect(bucket.id)}
            className="group text-left focus:outline-none"
          >
            <Card className="flex h-full flex-col justify-between p-3.5 transition hover:-translate-y-0.5 hover:border-brand-accent hover:shadow-md sm:p-5">
              <div className="flex items-center justify-between gap-2.5 sm:gap-3">
                <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                  <div
                    className={
                      tone === 'muted'
                        ? 'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground sm:h-10 sm:w-10'
                        : 'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white sm:h-10 sm:w-10'
                    }
                    style={
                      tone === 'primary'
                        ? { backgroundColor: 'var(--brand-primary)' }
                        : tone === 'accent'
                          ? { backgroundColor: 'var(--brand-accent)' }
                          : undefined
                    }
                  >
                    <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-bold text-foreground sm:text-base">
                      {bucket.name}
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      {formatFileCount(bucket.items.length)}
                    </p>
                  </div>
                </div>
                <ChevronRight className="hidden h-4 w-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-foreground sm:block" />
              </div>
            </Card>
          </button>
        )
      })}
    </div>
  )

  const renderResourceRow = (item: AcademicResource) => {
    const isSelected = selectedSet.has(item.id)
    const isPaid = paidResourceIds.has(item.id)
    return (
      <div
        key={item.id}
        className="flex flex-col gap-3 p-4 transition-colors hover:bg-muted/30 md:flex-row md:items-center md:justify-between"
      >
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="rounded-sm px-2 py-0.5 text-[10px] font-bold tracking-wide text-white"
              style={{ backgroundColor: 'var(--brand-primary)' }}
            >
              {getFileBadge(item.file_name, item.file_mime)}
            </span>
            <p className="truncate font-semibold text-foreground">{item.title}</p>
            <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-semibold text-foreground">
              {isPaid ? 'Unlocked' : formatMoney(item.price_ugx, currency)}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            {item.subject_name} · {item.class_name} · {item.term_name} · {item.category_name}
          </p>
          {item.description && (
            <p className="line-clamp-2 text-xs text-muted-foreground">{item.description}</p>
          )}
          <p className="truncate text-[11px] text-muted-foreground/80">
            {item.file_name} · {formatFileSize(item.file_size_bytes)}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => setPreviewTarget(item)}>
            <Eye className="h-3.5 w-3.5" />
            View
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => handleShareResource(item)}
            aria-label={`Share ${item.title}`}
          >
            <Share2 className="h-3.5 w-3.5" />
            Share
          </Button>
          {!isPaid && (
            <Button
              type="button"
              size="sm"
              variant={isSelected ? 'secondary' : 'primary'}
              onClick={() => toggleSelect(item.id)}
            >
              {isSelected ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              {isSelected ? 'Selected' : 'Select'}
            </Button>
          )}
        </div>
      </div>
    )
  }

  const previewIsPaid = Boolean(
    previewTarget &&
      (paidResourceIds.has(previewTarget.id) ||
        (order?.status === 'paid' &&
          order.items.some((i) => i.resource_id === previewTarget.id))),
  )

  const isTerminalOrder = Boolean(order && TERMINAL_ORDER_STATUSES.has(order.status))

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-foreground sm:text-3xl">Research Center</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Search for all schemes of work, lesson notes, holiday packages &amp; past papers.
            </p>
          </div>
          <button
            type="button"
            aria-label={searchOpen ? 'Close search' : 'Search resources'}
            aria-expanded={tab === 'browse' && searchOpen}
            onClick={() => {
              setTab('browse')
              setSearchOpen((prev) => !prev)
            }}
            className={`mt-0.5 inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${
              tab === 'browse' && searchOpen
                ? 'bg-brand-accent/15 text-brand-accent hover:bg-brand-accent/25'
                : 'bg-muted/70 text-foreground hover:bg-muted'
            }`}
          >
            {searchOpen ? (
              <>
                <X className="h-4 w-4" />
                <span>Close</span>
              </>
            ) : (
              <>
                <Search className="h-4 w-4" />
                <span>Search</span>
              </>
            )}
          </button>
        </div>

        <div
          role="tablist"
          aria-label="Research Center sections"
          className="grid w-full grid-cols-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'browse' && !searchOpen}
            onClick={() => {
              setTab('browse')
              setSearchOpen(false)
            }}
            className={cn(
              'flex items-center justify-center px-3 py-2.5 text-sm font-semibold transition',
              tab === 'browse' && !searchOpen
                ? 'text-foreground'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <span className="relative inline-flex items-center gap-2 pb-1">
              <Folder className="h-3.5 w-3.5" />
              <span>Home</span>
              {tab === 'browse' && !searchOpen && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-0 h-[2px] rounded-full bg-current"
                  style={{ left: '-30%', right: '-30%' }}
                />
              )}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'cart'}
            onClick={() => setTab('cart')}
            className={cn(
              'flex items-center justify-center px-3 py-2.5 text-sm font-semibold transition',
              tab === 'cart'
                ? 'text-foreground'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <span className="relative inline-flex items-center gap-2 pb-1">
              <CartCheckIcon className="h-3.5 w-3.5" />
              <span>Cart ({selectedIds.length})</span>
              {tab === 'cart' && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-0 h-[2px] rounded-full bg-current"
                  style={{ left: '-30%', right: '-30%' }}
                />
              )}
            </span>
          </button>
        </div>
      </div>

      {tab === 'browse' && searchOpen && (
        <Card className="p-3 sm:p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              setAppliedQuery(draftQuery.trim())
            }}
            className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
          >
            <div className="relative w-full flex-1">
              <Search
                size={16}
                className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                type="text"
                value={draftQuery}
                onChange={(e) => setDraftQuery(e.target.value)}
                placeholder="Search by title, subject, class, or file..."
                className="pl-8 pr-8"
                aria-label="Search"
                autoFocus
              />
              {draftQuery && (
                <button
                  type="button"
                  onClick={clearSearch}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                >
                  <X size={14} />
                </button>
              )}
            </div>
            <div className="flex gap-2">
              <Button type="submit" className="flex-1 sm:flex-none">
                Search
              </Button>
              {hasActiveSearch && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={clearSearch}
                  className="flex-1 sm:flex-none"
                >
                  Clear
                </Button>
              )}
            </div>
          </form>
        </Card>
      )}

      {tab === 'browse' && (
        <div className="grid grid-cols-2 gap-3">
          <Card>
            <CardContent className="flex items-center gap-3 px-3.5 py-3 sm:px-6 sm:py-3.5">
              <FileText className="h-4 w-4 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">Files</p>
                <p className="text-base font-bold text-foreground sm:text-lg">{resources.length}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center gap-3 px-3.5 py-3 sm:px-6 sm:py-3.5">
              <Layers className="h-4 w-4 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">Selected Total</p>
                <p className="truncate text-base font-bold text-foreground sm:text-lg">
                  {formatMoney(totalUGX, currency)}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {tab === 'browse' && (
        <>
          {loadingFilters || loadingBrowse ? (
            <PageSkeleton variant="list" className="px-0 py-0" />
          ) : hasActiveSearch ? (
            searchMatches.length === 0 ? (
              <Card className="border-dashed px-6 py-16 text-center">
                <FileText size={40} className="mx-auto mb-4 text-brand-accent opacity-30" />
                <h3 className="text-xl font-bold text-foreground">
                  No resources match for &ldquo;{appliedQuery}&rdquo;
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Try a different search term or{' '}
                  <button
                    type="button"
                    onClick={clearSearch}
                    className="font-medium text-brand-accent underline-offset-2 hover:underline"
                  >
                    clear search
                  </button>
                  .
                </p>
              </Card>
            ) : (
              <Card className="overflow-hidden">
                <div className="divide-y divide-border">{searchMatches.map(renderResourceRow)}</div>
              </Card>
            )
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <nav
                  aria-label="Folder breadcrumbs"
                  className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden text-sm"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSubjectFilter('')
                      setPath({ classId: null, termId: null, categoryId: null })
                    }}
                    className="shrink-0 whitespace-nowrap rounded-md px-2 py-1 font-medium hover:bg-muted"
                  >
                    Classes
                  </button>
                  {path.classId !== null && (
                    <>
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <button
                        type="button"
                        onClick={() => {
                          setSubjectFilter('')
                          setPath({ ...path, termId: null, categoryId: null })
                        }}
                        className="min-w-0 truncate rounded-md px-2 py-1 font-medium hover:bg-muted"
                        title={activeClass}
                      >
                        {activeClass}
                      </button>
                    </>
                  )}
                  {path.termId !== null && (
                    <>
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <button
                        type="button"
                        onClick={() => {
                          setSubjectFilter('')
                          setPath({ ...path, categoryId: null })
                        }}
                        className="min-w-0 truncate rounded-md px-2 py-1 font-medium hover:bg-muted"
                        title={activeTerm}
                      >
                        {activeTerm}
                      </button>
                    </>
                  )}
                  {path.categoryId !== null && (
                    <>
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <span
                        className="min-w-0 truncate rounded-md bg-muted px-2 py-1 font-semibold"
                        title={activeCategory}
                      >
                        {activeCategory}
                      </span>
                    </>
                  )}
                </nav>

                {path.classId !== null && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={goBack}
                    className="shrink-0 whitespace-nowrap"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Back
                  </Button>
                )}
              </div>

              {path.classId === null &&
                (classFolders.length === 0 ? (
                  <EmptyState
                    icon={FolderOpen}
                    title="No resources found"
                    description="No resources match your search."
                  />
                ) : (
                  renderFolders(classFolders, 'primary', (classId) =>
                    setPath({ classId, termId: null, categoryId: null }),
                  )
                ))}

              {path.classId !== null &&
                path.termId === null &&
                renderFolders(termFolders, 'accent', (termId) =>
                  setPath({ ...path, termId, categoryId: null }),
                )}

              {path.classId !== null &&
                path.termId !== null &&
                path.categoryId === null &&
                renderFolders(categoryFolders, 'muted', (categoryId) => {
                  setSubjectFilter('')
                  setPath({ ...path, categoryId })
                })}

              {path.classId !== null && path.termId !== null && path.categoryId !== null && (
                <div className="space-y-3">
                  {subjectOptionsInCategory.length > 1 && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-medium text-muted-foreground">
                        {formatFileCount(filesInCategory.length)} in {activeCategory}
                      </p>
                      <Select
                        value={subjectFilter}
                        onChange={(e) => setSubjectFilter(e.target.value)}
                        className="w-full sm:w-52"
                      >
                        <option value="">All Subjects</option>
                        {subjectOptionsInCategory.map((s) => (
                          <option key={s.id} value={String(s.id)}>
                            {s.name}
                          </option>
                        ))}
                      </Select>
                    </div>
                  )}

                  {filesInCategory.length === 0 ? (
                    <EmptyState
                      icon={FolderOpen}
                      title={`No files in ${activeCategory}`}
                      description="Try another subject or search for it"
                    />
                  ) : (
                    <Card className="overflow-hidden">
                      <div className="divide-y divide-border">
                        {filesInCategory.map(renderResourceRow)}
                      </div>
                    </Card>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {tab === 'cart' && (
        <div className="space-y-4">
          {selectedItems.length === 0 && !order ? (
            <EmptyState
              icon={CartCheckIcon as unknown as LucideIcon}
              title="No resources selected"
              description="Select or search from your classes."
              action={
                <Button type="button" variant="primary" onClick={() => setTab('browse')}>
                  Browse Classes
                </Button>
              }
            />
          ) : (
            <>
              {selectedItems.length > 0 && (
                <Card className="overflow-hidden">
                  <div className="divide-y divide-border">
                    {selectedItems.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-3 p-4"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p className="truncate font-semibold text-foreground">{item.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {item.class_name} · {item.term_name} · {item.subject_name}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-sm font-bold text-foreground">
                            {formatMoney(item.price_ugx, currency)}
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => toggleSelect(item.id)}
                            aria-label="Remove from cart"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {selectedItems.length > 0 && (
                <Card>
                  <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
                    <div>
                      <p className="text-xs text-muted-foreground">
                        {formatFileCount(selectedItems.length)} selected
                      </p>
                      <p className="text-xl font-bold text-foreground">
                        {formatMoney(totalUGX, currency)}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="primary"
                      onClick={() => openCheckoutWithIds(selectedIds)}
                    >
                      Checkout · {formatMoney(totalUGX, currency)}
                    </Button>
                  </CardContent>
                </Card>
              )}

              {order && (
                <OrderStatusPanel
                  order={order}
                  currency={currency}
                  downloadQueue={downloadQueue}
                  submittingOrder={submittingOrder}
                  onRetryPayment={handleRetryPayment}
                  onRetryDownload={handleRetrySingleDownload}
                  compact
                />
              )}
            </>
          )}
        </div>
      )}

      {selectedIds.length > 0 && tab === 'browse' && (
        <Card className="sticky bottom-4 z-30 mx-auto flex max-w-4xl items-center justify-between gap-4 px-5 py-4 shadow-xl">
          <div>
            <p className="text-sm font-semibold text-foreground">
              {selectedIds.length} selected
            </p>
            <p className="text-xs text-muted-foreground">
              {formatMoney(totalUGX, currency)}
            </p>
          </div>
          <Button
            type="button"
            variant="primary"
            onClick={() => openCheckoutWithIds(selectedIds)}
          >
            Checkout · {formatMoney(totalUGX, currency)}
          </Button>
        </Card>
      )}

      <Dialog
        open={previewTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPreviewTarget(null)
            if (typeof window !== 'undefined') {
              const url = new URL(window.location.href)
              if (url.searchParams.has('resource')) {
                url.searchParams.delete('resource')
                window.history.replaceState(window.history.state, '', url.toString())
              }
            }
          }
        }}
      >
        <DialogContent className="flex h-[82vh] max-w-4xl flex-col p-0">
          <DialogHeader className="border-b border-border px-5 py-3.5">
            <DialogTitle className="text-sm">{previewTarget?.title}</DialogTitle>
          </DialogHeader>
          {previewTarget && (
            <ProtectedPreviewViewer
              resource={previewTarget}
              isPaid={previewIsPaid}
              currency={currency}
              onSelectForCheckout={(item) => {
                setPreviewTarget(null)
                openCheckoutWithIds([item.id])
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={checkoutOpen} onOpenChange={setCheckoutOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader className="border-b border-border pb-3">
            <DialogTitle>Amount to pay: {formatMoney(checkoutTotalUGX, currency)}</DialogTitle>
          </DialogHeader>

          {!order ? (
            <form onSubmit={handleCheckoutSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant={provider === 'mtn_momo' ? 'primary' : 'outline'}
                  onClick={() => setProvider('mtn_momo')}
                >
                  MTN MoMo
                </Button>
                <Button
                  type="button"
                  variant={provider === 'airtel_money' ? 'primary' : 'outline'}
                  onClick={() => setProvider('airtel_money')}
                >
                  Airtel Money
                </Button>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="checkout-phone">Phone *</Label>
                <Input
                  id="checkout-phone"
                  required
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="checkout-name">Name (optional)</Label>
                  <Input
                    id="checkout-name"
                    type="text"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="checkout-email">Email (optional)</Label>
                  <Input
                    id="checkout-email"
                    type="email"
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                  />
                </div>
              </div>

              <Button type="submit" variant="primary" disabled={submittingOrder} className="w-full">
                {submittingOrder ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  formatMoney(checkoutTotalUGX, currency)
                )}
              </Button>
            </form>
          ) : (
            <div className="space-y-3">
              <OrderStatusPanel
                order={order}
                currency={currency}
                downloadQueue={downloadQueue}
                submittingOrder={submittingOrder}
                onRetryPayment={handleRetryPayment}
                onRetryDownload={handleRetrySingleDownload}
              />
              {isTerminalOrder && order.status !== 'paid' && (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    setOrder(null)
                    processedPaidOrderRef.current = null
                  }}
                >
                  Change payment details
                </Button>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}