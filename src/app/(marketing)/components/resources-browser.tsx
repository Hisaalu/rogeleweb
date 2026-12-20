'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  BookOpen,
  Check,
  Download,
  Eye,
  Loader2,
  RefreshCw,
  ShoppingBag,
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
import { Select } from '@/components/ui/select'
import { useToast } from '@/components/ui/toast-provider'
import {
  apiUrl,
  browseResources,
  checkoutResources,
  fetchAcademicTerms,
  fetchOrderStatus,
  fetchResourceCategories,
  getResourcePreviewUrl,
  retryOrderPayment,
  runSequentialDownloads,
  type AcademicResource,
  type AcademicTerm,
  type CategoryGroup,
  type DownloadProgressState,
  type OrderStatus,
  type PaymentProvider,
  type ResourceCategory,
} from '@/lib/resources.client'

interface ClassOption {
  id: number
  name: string
}

interface SubjectOption {
  id: number
  name: string
  class_id?: number
}

function formatMoney(amount: number, currency: string): string {
  return `${currency} ${amount.toLocaleString()}`
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function ResourcesBrowser({ currency }: { currency: string }) {
  const { showToast } = useToast()

  const [classes, setClasses] = useState<ClassOption[]>([])
  const [terms, setTerms] = useState<AcademicTerm[]>([])
  const [subjects, setSubjects] = useState<SubjectOption[]>([])
  const [categories, setCategories] = useState<ResourceCategory[]>([])

  const [selectedClassId, setSelectedClassId] = useState<number | null>(null)
  const [selectedTermId, setSelectedTermId] = useState<number | null>(null)
  const [selectedSubjectId, setSelectedSubjectId] = useState<number | null>(null)

  const [groups, setGroups] = useState<CategoryGroup[]>([])
  const [loadingFilters, setLoadingFilters] = useState(true)
  const [loadingSubjects, setLoadingSubjects] = useState(false)
  const [loadingBrowse, setLoadingBrowse] = useState(false)

  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [resourceIndex, setResourceIndex] = useState<Record<number, AcademicResource>>({})
  const [previewTarget, setPreviewTarget] = useState<AcademicResource | null>(null)

  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [provider, setProvider] = useState<PaymentProvider>('mtn_momo')
  const [phone, setPhone] = useState('')
  const [guestName, setGuestName] = useState('')
  const [guestEmail, setGuestEmail] = useState('')
  const [submittingOrder, setSubmittingOrder] = useState(false)

  const [order, setOrder] = useState<OrderStatus | null>(null)
  const [downloadQueue, setDownloadQueue] = useState<Record<number, DownloadProgressState>>({})
  const [isDownloadingAll, setIsDownloadingAll] = useState(false)

  useEffect(() => {
    let active = true
    async function loadInitial() {
      setLoadingFilters(true)
      try {
        const [classesRes, termsData, catsData] = await Promise.all([
          fetch(apiUrl('/api/v1/config/classes'), { cache: 'no-store' }),
          fetchAcademicTerms(true),
          fetchResourceCategories(true),
        ])
        if (!classesRes.ok) throw new Error('Failed to load classes')
        const classesJson = await classesRes.json()
        const list: ClassOption[] = Array.isArray(classesJson)
          ? classesJson
          : Array.isArray(classesJson?.data)
            ? classesJson.data
            : []
        if (!active) return
        setClasses(list)
        setTerms(termsData)
        setCategories(catsData)
      } catch (err) {
        if (active) {
          showToast(
            err instanceof Error ? err.message : 'Unable to load filters',
            'error',
          )
        }
      } finally {
        if (active) setLoadingFilters(false)
      }
    }
    loadInitial()
    return () => {
      active = false
    }
  }, [showToast])

  useEffect(() => {
    setSelectedSubjectId(null)
    setGroups([])
    setSubjects([])
    if (!selectedClassId) return

    let active = true
    async function loadSubjects() {
      setLoadingSubjects(true)
      try {
        const res = await fetch(
          apiUrl(`/api/v1/resources/subjects?class_id=${encodeURIComponent(String(selectedClassId))}`),
          { cache: 'no-store' },
        )
        if (!res.ok) throw new Error('Failed to load subjects')
        const json = await res.json()
        const list: SubjectOption[] = Array.isArray(json)
          ? json
          : Array.isArray(json?.data)
            ? json.data
            : []
        const scoped = list.filter(
          (s) =>
            s.class_id === undefined ||
            s.class_id === null ||
            Number(s.class_id) === selectedClassId,
        )
        if (active) setSubjects(scoped.length > 0 ? scoped : list)
      } catch {
        if (active) setSubjects([])
      } finally {
        if (active) setLoadingSubjects(false)
      }
    }
    loadSubjects()
    return () => {
      active = false
    }
  }, [selectedClassId])

  useEffect(() => {
    if (!selectedClassId || !selectedTermId || !selectedSubjectId) {
      setGroups([])
      return
    }

    let active = true
    async function loadGroups() {
      setLoadingBrowse(true)
      try {
        const data = await browseResources({
          classId: selectedClassId!,
          termId: selectedTermId!,
          subjectId: selectedSubjectId!,
        })
        if (!active) return
        setGroups(data)
        setResourceIndex((prev) => {
          const next = { ...prev }
          for (const g of data) {
            for (const item of g.resources) {
              next[item.id] = item
            }
          }
          return next
        })
      } catch (err) {
        if (active) {
          showToast(
            err instanceof Error ? err.message : 'Unable to load resources',
            'error',
          )
        }
      } finally {
        if (active) setLoadingBrowse(false)
      }
    }
    loadGroups()
    return () => {
      active = false
    }
  }, [selectedClassId, selectedTermId, selectedSubjectId, showToast])

  useEffect(() => {
    if (!order || order.status !== 'pending') return

    const timer = setInterval(async () => {
      try {
        const updated = await fetchOrderStatus(order.order_ref, {
          token: order.access_token,
        })
        setOrder(updated)
        if (updated.status === 'paid') {
          clearInterval(timer)
          await triggerSequentialDownloads(updated)
        }
      } catch {
        // transient polling error
      }
    }, 3500)

    return () => clearInterval(timer)
  }, [order])

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    )
  }

  const selectedItems = useMemo(
    () => selectedIds.map((id) => resourceIndex[id]).filter(Boolean),
    [selectedIds, resourceIndex],
  )

  const totalUGX = useMemo(
    () => selectedItems.reduce((sum, item) => sum + item.price_ugx, 0),
    [selectedItems],
  )

  async function triggerSequentialDownloads(paidOrder: OrderStatus) {
    if (isDownloadingAll || paidOrder.items.length === 0) return
    setIsDownloadingAll(true)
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
    setIsDownloadingAll(false)
  }

  async function handleCheckoutSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (selectedIds.length === 0) return
    setSubmittingOrder(true)
    try {
      const created = await checkoutResources({
        resource_ids: selectedIds,
        provider,
        phone: phone.trim(),
        guest_name: guestName.trim() || undefined,
        guest_email: guestEmail.trim() || undefined,
      })
      setOrder(created)
      setSelectedIds([])
      if (created.status === 'paid') {
        await triggerSequentialDownloads(created)
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Checkout failed', 'error')
    } finally {
      setSubmittingOrder(false)
    }
  }

  async function handleRetryPayment() {
    if (!order) return
    setSubmittingOrder(true)
    try {
      const retried = await retryOrderPayment(order.order_ref, {
        token: order.access_token,
      })
      setOrder(retried)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Retry failed', 'error')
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

  return (
    <div className="space-y-8">
      {categories.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {categories.map((cat) => (
            <span
              key={cat.id}
              className="rounded-sm border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-foreground"
            >
              {cat.name} · {formatMoney(cat.price_ugx, currency)}
            </span>
          ))}
        </div>
      )}

      <Card>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="browse-class">Class</Label>
            <Select
              id="browse-class"
              disabled={loadingFilters}
              value={selectedClassId ?? ''}
              onChange={(e) =>
                setSelectedClassId(e.target.value ? Number(e.target.value) : null)
              }
            >
              <option value="">All Classes</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="browse-term">Term</Label>
            <Select
              id="browse-term"
              disabled={loadingFilters}
              value={selectedTermId ?? ''}
              onChange={(e) =>
                setSelectedTermId(e.target.value ? Number(e.target.value) : null)
              }
            >
              <option value="">All Terms</option>
              {terms.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="browse-subject">Subject</Label>
            <Select
              id="browse-subject"
              disabled={!selectedClassId || loadingSubjects}
              value={selectedSubjectId ?? ''}
              onChange={(e) =>
                setSelectedSubjectId(e.target.value ? Number(e.target.value) : null)
              }
            >
              <option value="">
                {loadingSubjects
                  ? 'Loading...'
                  : selectedClassId
                    ? 'Select subject'
                    : 'Select class first'}
              </option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </div>
        </CardContent>
      </Card>

      {!selectedClassId || !selectedTermId || !selectedSubjectId ? (
        <EmptyState
          icon={BookOpen}
          title="Choose class, term, and subject"
          description="Select all three filters above to browse published resources."
        />
      ) : loadingBrowse ? (
        <div className="flex items-center justify-center py-16 text-muted-foreground">
          <Loader2 size={20} className="animate-spin" />
        </div>
      ) : groups.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No resources found"
          description="No published resources match this combination yet."
        />
      ) : (
        <div className="space-y-10">
          {groups.map((group) => (
            <div key={group.category_id} className="space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div className="flex items-center gap-2.5">
                  <BookOpen size={18} style={{ color: 'var(--brand-accent)' }} />
                  <h2 className="text-xl font-bold text-foreground">{group.category_name}</h2>
                </div>
                <span className="text-sm font-semibold text-muted-foreground">
                  {formatMoney(group.price_ugx, currency)}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {group.resources.map((item) => {
                  const isSelected = selectedIds.includes(item.id)
                  return (
                    <Card
                      key={item.id}
                      className="flex flex-col justify-between transition hover:-translate-y-0.5 hover:shadow-md"
                    >
                      <CardContent className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-base font-semibold text-foreground">
                            {item.title}
                          </h3>
                          <span className="shrink-0 rounded-sm bg-muted px-2.5 py-1 text-xs font-semibold text-foreground">
                            {formatMoney(item.price_ugx, currency)}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {item.class_name} · {item.term_name} · {item.subject_name}
                        </p>
                        {item.description && (
                          <p className="line-clamp-2 text-sm text-muted-foreground">
                            {item.description}
                          </p>
                        )}
                        <p className="text-xs text-muted-foreground">
                          {item.file_name} · {formatFileSize(item.file_size_bytes)}
                        </p>
                      </CardContent>

                      <div className="flex items-center gap-2 border-t border-border px-5 py-3">
                        {item.has_preview && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setPreviewTarget(item)}
                          >
                            <Eye size={15} />
                            Preview
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          variant={isSelected ? 'secondary' : 'primary'}
                          className="ml-auto"
                          onClick={() => toggleSelect(item.id)}
                        >
                          {isSelected ? (
                            <>
                              <Check size={15} />
                              Selected
                            </>
                          ) : (
                            <>
                              <ShoppingBag size={15} />
                              Select
                            </>
                          )}
                        </Button>
                      </div>
                    </Card>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedIds.length > 0 && (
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
            onClick={() => {
              setOrder(null)
              setCheckoutOpen(true)
            }}
          >
            Checkout · {formatMoney(totalUGX, currency)}
          </Button>
        </Card>
      )}

      <Dialog
        open={previewTarget !== null}
        onOpenChange={(open) => !open && setPreviewTarget(null)}
      >
        <DialogContent className="flex h-[82vh] max-w-4xl flex-col p-0">
          <DialogHeader className="border-b border-border px-5 py-3.5">
            <DialogTitle className="text-sm">{previewTarget?.title}</DialogTitle>
          </DialogHeader>
          {previewTarget && (
            <iframe
              src={getResourcePreviewUrl(previewTarget.id)}
              title={previewTarget.title}
              className="h-full w-full flex-1 bg-background"
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={checkoutOpen} onOpenChange={setCheckoutOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader className="border-b border-border pb-3">
            <DialogTitle>{formatMoney(totalUGX, currency)}</DialogTitle>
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
                <Label htmlFor="checkout-phone">Phone</Label>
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
                  <Label htmlFor="checkout-name">Name</Label>
                  <Input
                    id="checkout-name"
                    type="text"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="checkout-email">Email</Label>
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
                  formatMoney(totalUGX, currency)
                )}
              </Button>
            </form>
          ) : (
            <div className="space-y-4">
              <Card className="p-4 text-sm">
                <p className="font-semibold text-foreground">{order.order_ref}</p>
                <p className="text-muted-foreground">
                  {order.status.toUpperCase()} · {formatMoney(order.total_ugx, currency)}
                </p>
              </Card>

              {order.status === 'pending' && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 size={15} className="animate-spin" />
                  Pending approval
                </div>
              )}

              {(order.status === 'failed' ||
                order.status === 'cancelled' ||
                order.status === 'expired') && (
                <Button
                  type="button"
                  variant="primary"
                  disabled={submittingOrder}
                  onClick={handleRetryPayment}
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
                            onClick={() => handleRetrySingleDownload(item.resource_id)}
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
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}