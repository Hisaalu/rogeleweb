'use client'

import { forwardRef, useCallback, useEffect, useMemo, useState } from 'react'
import {
  Eye,
  FileText,
  Folder,
  Globe,
  HardDrive,
  Loader2,
  Lock,
  Pencil,
  Search,
  Trash2,
  Upload,
  X,
  type LucideIcon,
  type LucideProps,
} from 'lucide-react'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { PageSkeleton } from '@/components/ui/page-skeleton'
import { useToast } from '@/components/ui/toast-provider'
import { cn } from '@/lib/utils'
import { ResourceBulkUpload } from './resource-bulk-upload'
import { ResourceEditDialog } from './components/resource-edit-dialog'
import {
  ResourceFolderExplorer,
  type FolderBucket,
  type FolderPath,
} from './components/resource-folder-explorer'
import { useTeacherResourceActions } from './use-teacher-resource-actions'
import {
  apiUrl,
  fetchAcademicTerms,
  fetchResourceCategories,
  fetchTeacherPurchases,
  fetchTeacherResources,
  getResourcePreviewUrl,
  runSequentialDownloads,
  type AcademicResource,
  type AcademicTerm,
  type OrderStatus,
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

type StatusFilter = 'all' | 'published' | 'draft'

const STATUS_FILTERS: ReadonlyArray<{ key: StatusFilter; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'published', label: 'Published' },
  { key: 'draft', label: 'Drafts' },
]

const OrderCartCheckIcon = forwardRef<SVGSVGElement, LucideProps>(
  function OrderCartCheckIcon({ className = 'h-3.5 w-3.5', ...props }, ref) {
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

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function getFileBadge(fileName: string, mime?: string): string {
  const ext = fileName.split('.').pop()?.toUpperCase()
  if (ext && ext.length <= 5) return ext
  if (mime?.includes('pdf')) return 'PDF'
  if (mime?.includes('word')) return 'DOC'
  return 'FILE'
}

function summarizeItems(items: AcademicResource[]) {
  let published = 0
  let bytes = 0
  for (const r of items) {
    if (r.is_published) published += 1
    bytes += r.file_size_bytes || 0
  }
  return { count: items.length, published, drafts: items.length - published, bytes }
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

export function TeacherResourcesClient({
  initialToken,
}: {
  initialToken: string
}) {
  const { showToast } = useToast()

  const [tab, setTab] = useState<'manage' | 'upload' | 'purchases'>('manage')
  const [token] = useState(initialToken)
  const [resources, setResources] = useState<AcademicResource[]>([])
  const [purchases, setPurchases] = useState<OrderStatus[]>([])
  const [loading, setLoading] = useState(true)

  const [path, setPath] = useState<FolderPath>({
    classId: null,
    termId: null,
    categoryId: null,
  })
  const [subjectFilter, setSubjectFilter] = useState('')

  const [searchOpen, setSearchOpen] = useState(false)
  const [draftQuery, setDraftQuery] = useState('')
  const [appliedQuery, setAppliedQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')

  const [classes, setClasses] = useState<ClassOption[]>([])
  const [terms, setTerms] = useState<AcademicTerm[]>([])
  const [categories, setCategories] = useState<ResourceCategory[]>([])
  const [editSubjects, setEditSubjects] = useState<SubjectOption[]>([])
  const [loadingEditSubjects, setLoadingEditSubjects] = useState(false)

  const [previewTarget, setPreviewTarget] = useState<AcademicResource | null>(null)
  const [deleteTargetId, setDeleteTargetId] = useState<number | null>(null)
  const [downloadingRef, setDownloadingRef] = useState<string | null>(null)

  const [editingResource, setEditingResource] = useState<AcademicResource | null>(null)
  const [editTab, setEditTab] = useState<'details' | 'file'>('details')
  const [replacementFile, setReplacementFile] = useState<File | null>(null)
  const [confirmDeleteReupload, setConfirmDeleteReupload] = useState(false)

  const {
    savingEdit,
    replacingFile,
    togglingId,
    deleting,
    saveDetails,
    replaceInPlace,
    deleteAndReupload,
    togglePublish,
    confirmDelete,
  } = useTeacherResourceActions({
    token,
    showToast,
    setResources,
    editingResource,
    setEditingResource,
    replacementFile,
    setReplacementFile,
    setConfirmDeleteReupload,
    deleteTargetId,
    setDeleteTargetId,
  })

  const loadSubjectsForClass = useCallback(async (classId: number): Promise<SubjectOption[]> => {
    if (!classId) return []
    const res = await fetch(
      apiUrl(`/api/v1/resources/subjects?class_id=${encodeURIComponent(String(classId))}`),
      { cache: 'no-store' },
    )
    if (!res.ok) return []
    const json = await res.json()
    const list: SubjectOption[] = Array.isArray(json)
      ? json
      : Array.isArray(json?.data)
        ? json.data
        : []
    const scoped = list.filter(
      (s) => s.class_id === undefined || s.class_id === null || Number(s.class_id) === classId,
    )
    return scoped.length > 0 ? scoped : list
  }, [])

  const loadMeta = useCallback(async () => {
    try {
      const [classesRes, termsData, catsData] = await Promise.all([
        fetch(apiUrl('/api/v1/config/classes'), { cache: 'no-store' }),
        fetchAcademicTerms(false),
        fetchResourceCategories(false),
      ])
      if (classesRes.ok) {
        const json = await classesRes.json()
        const list: ClassOption[] = Array.isArray(json)
          ? json
          : Array.isArray(json?.data)
            ? json.data
            : []
        setClasses(list)
      }
      setTerms(termsData)
      setCategories(catsData)
    } catch {
      // non-blocking metadata load
    }
  }, [])

  const loadData = useCallback(
    async (authToken: string) => {
      if (!authToken) {
        setResources([])
        setPurchases([])
        setLoading(false)
        return
      }
      setLoading(true)
      try {
        const [resPage, ordList] = await Promise.all([
          fetchTeacherResources(authToken, { page: 1, perPage: 200 }),
          fetchTeacherPurchases(authToken),
        ])
        setResources(resPage.data)
        setPurchases(ordList)
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Failed to load resources',
          'error',
        )
      } finally {
        setLoading(false)
      }
    },
    [showToast],
  )

  useEffect(() => {
    loadMeta()
    loadData(token)
  }, [loadData, loadMeta, token])

  const stats = useMemo(() => summarizeItems(resources), [resources])
  const hasActiveFilter = appliedQuery.trim().length > 0 || statusFilter !== 'all'

  const searchMatches = useMemo(() => {
    if (!hasActiveFilter) return []
    const q = appliedQuery.trim().toLowerCase()
    return resources.filter((item) => {
      if (statusFilter === 'published' && !item.is_published) return false
      if (statusFilter === 'draft' && item.is_published) return false
      if (!q) return true
      return (
        item.title.toLowerCase().includes(q) ||
        item.file_name.toLowerCase().includes(q) ||
        item.category_name.toLowerCase().includes(q) ||
        item.class_name.toLowerCase().includes(q) ||
        item.term_name.toLowerCase().includes(q) ||
        item.subject_name.toLowerCase().includes(q)
      )
    })
  }, [resources, appliedQuery, statusFilter, hasActiveFilter])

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
    for (const r of resourcesInTerm) {
      if (r.category_id === path.categoryId) map.set(r.subject_id, r.subject_name)
    }
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [resourcesInTerm, path.categoryId])

  const submitSearch = useCallback((value: string) => {
    setAppliedQuery(value.trim())
  }, [])

  const clearSearch = useCallback(() => {
    setDraftQuery('')
    setAppliedQuery('')
    setStatusFilter('all')
  }, [])

  const toggleSearch = useCallback(() => {
    setTab('manage')
    setSearchOpen((prev) => {
      const next = !prev
      if (!next) clearSearch()
      return next
    })
  }, [clearSearch])

  const openEditModal = useCallback(
    async (item: AcademicResource, initialTab: 'details' | 'file' = 'details') => {
      setEditingResource(item)
      setEditTab(initialTab)
      setReplacementFile(null)
      setConfirmDeleteReupload(false)
      setLoadingEditSubjects(true)
      try {
        setEditSubjects(await loadSubjectsForClass(item.class_id))
      } finally {
        setLoadingEditSubjects(false)
      }
    },
    [loadSubjectsForClass],
  )

  const handleEditClassChange = useCallback(
    async (classId: number) => {
      setLoadingEditSubjects(true)
      try {
        setEditSubjects(await loadSubjectsForClass(classId))
      } finally {
        setLoadingEditSubjects(false)
      }
    },
    [loadSubjectsForClass],
  )

  const handleDownloadOrder = useCallback(async (ord: OrderStatus) => {
    setDownloadingRef(ord.order_ref)
    try {
      await runSequentialDownloads(ord.items, () => {})
    } finally {
      setDownloadingRef(null)
    }
  }, [])

  const renderResourceRow = useCallback(
    (item: AcademicResource) => (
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
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                item.is_published
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
              }`}
            >
              {item.is_published ? 'Published' : 'Draft'}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            {item.subject_name} · {item.class_name} · {item.term_name} · {item.category_name}
          </p>
          <p className="truncate text-[11px] text-muted-foreground/80">
            {item.file_name} · {formatFileSize(item.file_size_bytes)}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => setPreviewTarget(item)}>
            <Eye className="h-3.5 w-3.5" />
            View
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => openEditModal(item, 'details')}>
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={togglingId === item.id}
            onClick={() => togglePublish(item)}
            title={item.is_published ? 'Move to draft' : 'Publish'}
          >
            {item.is_published ? <Globe className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{item.is_published ? 'Unpublish' : 'Publish'}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setDeleteTargetId(item.id)}
            aria-label="Delete resource"
          >
            <Trash2 className="h-3.5 w-3.5 text-destructive" />
          </Button>
        </div>
      </div>
    ),
    [openEditModal, togglePublish, togglingId],
  )

  const editBusy = savingEdit || replacingFile

  const searchTrigger = (
    <button
      type="button"
      onClick={toggleSearch}
      aria-label={searchOpen ? 'Close search' : 'Search resources'}
      aria-expanded={tab === 'manage' && searchOpen}
      className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-background/40 text-foreground ring-1 ring-inset ring-white/20 transition hover:bg-muted/80"
    >
      {searchOpen ? <X size={18} /> : <Search size={18} />}
    </button>
  )

  return (
    <>
      <PageHeader
        title="Resource Center"
        fallbackHref="/teacher"
        action={searchTrigger}
      />

      <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <div
          role="tablist"
          aria-label="Resource Center sections"
          className="grid w-full grid-cols-3"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'manage' && !searchOpen}
            onClick={() => {
              setTab('manage')
              setSearchOpen(false)
            }}
            className={cn(
              'flex items-center justify-center px-3 py-2.5 text-sm font-semibold transition',
              tab === 'manage' && !searchOpen
                ? 'text-foreground'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <span className="relative inline-flex items-center gap-2 pb-1">
              <Folder className="h-3.5 w-3.5" />
              <span>Home</span>
              {tab === 'manage' && !searchOpen && (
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
            aria-selected={tab === 'upload'}
            onClick={() => setTab('upload')}
            className={cn(
              'flex items-center justify-center px-3 py-2.5 text-sm font-semibold transition',
              tab === 'upload'
                ? 'text-foreground'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <span className="relative inline-flex items-center gap-2 pb-1">
              <Upload className="h-3.5 w-3.5" />
              <span>Upload</span>
              {tab === 'upload' && (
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
            aria-selected={tab === 'purchases'}
            onClick={() => setTab('purchases')}
            className={cn(
              'flex items-center justify-center px-3 py-2.5 text-sm font-semibold transition',
              tab === 'purchases'
                ? 'text-foreground'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <span className="relative inline-flex items-center gap-2 pb-1">
              <OrderCartCheckIcon className="h-3.5 w-3.5" />
              <span>Orders-{purchases.length}</span>
              {tab === 'purchases' && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-0 h-[2px] rounded-full bg-current"
                  style={{ left: '-30%', right: '-30%' }}
                />
              )}
            </span>
          </button>
        </div>

        {!loading && !token && (
          <Card className="border-destructive/50 bg-destructive/10">
            <CardContent className="py-3 text-sm text-destructive">
              Session expired or missing. Please sign in again to upload or manage resources.
            </CardContent>
          </Card>
        )}

        {tab === 'manage' && searchOpen && (
          <Card className="p-3 sm:p-4">
            <form
              onSubmit={(e) => {
                e.preventDefault()
                submitSearch(draftQuery)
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
                  placeholder="Search resources by title, subject, class, or file..."
                  className="pl-8 pr-8"
                  aria-label="Search resources"
                  autoFocus
                />
                {draftQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setDraftQuery('')
                      setAppliedQuery('')
                    }}
                    aria-label="Clear search"
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1 rounded-md border border-border bg-background p-1">
                {STATUS_FILTERS.map(({ key, label }) => (
                  <Button
                    key={key}
                    type="button"
                    size="sm"
                    variant={statusFilter === key ? 'primary' : 'ghost'}
                    onClick={() => setStatusFilter(key)}
                  >
                    {label}
                  </Button>
                ))}
              </div>

              <div className="flex gap-2">
                <Button type="submit" className="flex-1 sm:flex-none">
                  Search
                </Button>
                {hasActiveFilter && (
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

        {tab === 'manage' && (
          <div className="grid grid-cols-2 gap-3">
            <Card>
              <CardContent className="flex items-center gap-3 px-3.5 py-3 sm:px-6 sm:py-3.5">
                <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Files</p>
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <p className="text-base font-bold text-foreground sm:text-lg">{stats.count}</p>
                    <p className="text-[11px] text-muted-foreground sm:text-xs">
                      <span className="font-medium text-emerald-700 dark:text-emerald-300">
                        {stats.published} pub
                      </span>
                      {' · '}
                      <span>
                        {stats.drafts} {stats.drafts === 1 ? 'draft' : 'drafts'}
                      </span>
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-center gap-3 px-3.5 py-3 sm:px-6 sm:py-3.5">
                <HardDrive className="h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Storage Used</p>
                  <p className="truncate text-base font-bold text-foreground sm:text-lg">
                    {formatFileSize(stats.bytes)}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {tab === 'upload' && (
          <ResourceBulkUpload
            bearerToken={token}
            onUploaded={(created) => {
              setResources((prev) => [...created, ...prev])
              setTab('manage')
            }}
          />
        )}

        {tab === 'manage' && (
          <>
            {loading ? (
              <PageSkeleton variant="list" className="px-0 py-0" />
            ) : hasActiveFilter ? (
              searchMatches.length === 0 ? (
                <Card className="border-dashed px-6 py-16 text-center">
                  <FileText size={40} className="mx-auto mb-4 text-brand-accent opacity-30" />
                  <h3 className="text-xl font-bold text-foreground">
                    No resources match
                    {appliedQuery && <> for &ldquo;{appliedQuery}&rdquo;</>}
                    {statusFilter !== 'all' && <> with status &ldquo;{statusFilter}&rdquo;</>}
                  </h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Try a different search term or{' '}
                    <button
                      type="button"
                      onClick={clearSearch}
                      className="font-medium text-brand-accent underline-offset-2 hover:underline"
                    >
                      clear all filters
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
              <ResourceFolderExplorer
                path={path}
                onChangePath={setPath}
                classFolders={classFolders}
                termFolders={termFolders}
                categoryFolders={categoryFolders}
                filesInCategory={filesInCategory}
                subjectOptions={subjectOptionsInCategory}
                subjectFilter={subjectFilter}
                onSubjectFilterChange={setSubjectFilter}
                onOpenUpload={() => setTab('upload')}
                summarizeItems={summarizeItems}
                renderRow={renderResourceRow}
              />
            )}
          </>
        )}

        {tab === 'purchases' && (
          <div className="space-y-3">
            {purchases.length === 0 ? (
              <EmptyState
                icon={OrderCartCheckIcon as unknown as LucideIcon}
                title="No orders yet"
                description="No completed and pending order yet."
              />
            ) : (
              purchases.map((ord) => (
                <Card key={ord.order_ref}>
                  <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <p className="font-bold text-foreground">{ord.order_ref}</p>
                        <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-semibold uppercase text-foreground">
                          {ord.status}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {ord.provider.replace('_', ' ').toUpperCase()} · UGX {ord.total_ugx.toLocaleString()} · {ord.items.length} file(s)
                      </p>
                    </div>
                    {ord.status === 'paid' && ord.items.length > 0 && (
                      <Button
                        type="button"
                        size="sm"
                        variant="primary"
                        disabled={downloadingRef === ord.order_ref}
                        onClick={() => handleDownloadOrder(ord)}
                      >
                        {downloadingRef === ord.order_ref ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          `Download (${ord.items.length})`
                        )}
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        )}
      </div>

      <Dialog
        open={previewTarget !== null}
        onOpenChange={(open) => !open && setPreviewTarget(null)}
      >
        <DialogContent className="flex h-[88dvh] max-w-5xl flex-col gap-0 overflow-hidden p-0 sm:h-[86vh]">
          <DialogHeader className="flex flex-col gap-2.5 border-b border-border bg-muted/30 px-4 py-3 pr-12 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-5 sm:pr-14">
            <div className="flex min-w-0 items-start gap-2.5 sm:items-center">
              {previewTarget && (
                <span
                  className="mt-0.5 shrink-0 rounded-sm px-2 py-0.5 text-[10px] font-bold tracking-wide text-white sm:mt-0"
                  style={{ backgroundColor: 'var(--brand-primary)' }}
                >
                  {getFileBadge(previewTarget.file_name, previewTarget.file_mime)}
                </span>
              )}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <DialogTitle className="truncate text-sm font-semibold">
                    {previewTarget?.title ?? 'Preview'}
                  </DialogTitle>
                  {previewTarget && (
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        previewTarget.is_published
                          ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                      }`}
                    >
                      {previewTarget.is_published ? 'Published' : 'Draft'}
                    </span>
                  )}
                </div>
                {previewTarget && (
                  <p className="truncate text-[11px] text-muted-foreground sm:text-xs">
                    {previewTarget.class_name} · {previewTarget.term_name} ·{' '}
                    {previewTarget.subject_name} ·{' '}
                    {formatFileSize(previewTarget.file_size_bytes)}
                  </p>
                )}
              </div>
            </div>

            {previewTarget && (
              <div className="flex shrink-0 items-center gap-1.5">
                <a
                  href={getResourcePreviewUrl(previewTarget.id)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition hover:bg-muted sm:flex-initial"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Open tab</span>
                </a>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="flex-1 sm:flex-initial"
                  onClick={() => {
                    const target = previewTarget
                    setPreviewTarget(null)
                    openEditModal(target, 'details')
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </Button>
              </div>
            )}
          </DialogHeader>

          {previewTarget && (
            <div className="relative flex-1 bg-muted/20">
              <iframe
                src={getResourcePreviewUrl(previewTarget.id)}
                title={previewTarget.title}
                className="h-full w-full border-0 bg-background"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ResourceEditDialog
        resource={editingResource}
        initialTab={editTab}
        busy={editBusy}
        savingDetails={savingEdit}
        replacingFile={replacingFile}
        classes={classes}
        terms={terms}
        categories={categories}
        subjects={editSubjects}
        loadingSubjects={loadingEditSubjects}
        replacementFile={replacementFile}
        confirmDeleteReupload={confirmDeleteReupload}
        formatFileSize={formatFileSize}
        onClassChange={handleEditClassChange}
        onReplacementFileChange={setReplacementFile}
        onConfirmDeleteReuploadChange={setConfirmDeleteReupload}
        onSaveDetails={saveDetails}
        onReplaceInPlace={replaceInPlace}
        onDeleteAndReupload={deleteAndReupload}
        onClose={() => {
          setEditingResource(null)
          setConfirmDeleteReupload(false)
        }}
      />

      <ConfirmDialog
        open={deleteTargetId !== null}
        onOpenChange={(open) => !open && !deleting && setDeleteTargetId(null)}
        title="Delete resource"
        description="This permanently removes the file and metadata."
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </>
  )
}