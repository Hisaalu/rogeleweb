'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  CalendarRange,
  Check,
  FileText,
  FolderOpen,
  Globe,
  Layers,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { PageSkeleton } from '@/components/ui/page-skeleton'
import { useToast } from '@/components/ui/toast-provider'
import { cn } from '@/lib/utils'
import {
  createAcademicTerm,
  createResourceCategory,
  deleteAcademicTerm,
  deleteResourceCategory,
  deleteTeacherResource,
  fetchAdminResources,
  fetchAllAcademicTerms,
  fetchAllResourceCategories,
  fetchPublicClasses,
  fetchSubjectsForClass,
  setTeacherResourcePublished,
  updateAcademicTerm,
  updateResourceCategory,
  type AcademicResource,
  type AcademicTerm,
  type ClassOption,
  type ResourceCategory,
  type SubjectOption,
} from '@/lib/resources.client'

type AdminTab = 'categories' | 'coverage' | 'terms' | 'resources'

type DeleteTarget =
  | { kind: 'resource'; id: number; label: string }
  | { kind: 'category'; id: number; label: string }
  | { kind: 'term'; id: number; label: string }

const STATUS_BADGE = {
  active: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  inactive: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
} as const

function toSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function sortByOrder<T extends { id: number; sort_order: number }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
}

function withBang(message: string): string {
  const trimmed = message.trim()
  return trimmed.endsWith('!') ? trimmed : `${trimmed}!`
}

export function AdminResourcesClient({ initialToken }: { initialToken: string }) {
  const { showToast } = useToast()
  const token = initialToken
  const [tab, setTab] = useState<AdminTab>('categories')
  const [loading, setLoading] = useState(true)

  const [categories, setCategories] = useState<ResourceCategory[]>([])
  const [terms, setTerms] = useState<AcademicTerm[]>([])
  const [classes, setClasses] = useState<ClassOption[]>([])
  const [subjects, setSubjects] = useState<SubjectOption[]>([])
  const [resources, setResources] = useState<AcademicResource[]>([])

  const [catDialogOpen, setCatDialogOpen] = useState(false)
  const [editingCat, setEditingCat] = useState<ResourceCategory | null>(null)
  const [catName, setCatName] = useState('')
  const [catSlug, setCatSlug] = useState('')
  const [catSlugTouched, setCatSlugTouched] = useState(false)
  const [catPrice, setCatPrice] = useState('0')
  const [catSort, setCatSort] = useState('1')
  const [catActive, setCatActive] = useState(true)
  const [savingCat, setSavingCat] = useState(false)
  const [togglingCatId, setTogglingCatId] = useState<number | null>(null)

  const [termDialogOpen, setTermDialogOpen] = useState(false)
  const [editingTerm, setEditingTerm] = useState<AcademicTerm | null>(null)
  const [termName, setTermName] = useState('')
  const [termSort, setTermSort] = useState('1')
  const [termActive, setTermActive] = useState(true)
  const [savingTerm, setSavingTerm] = useState(false)
  const [togglingTermId, setTogglingTermId] = useState<number | null>(null)

  const [search, setSearch] = useState('')
  const [filterCat, setFilterCat] = useState('')
  const [filterClass, setFilterClass] = useState('')
  const [filterTerm, setFilterTerm] = useState('')
  const [filterStatus, setFilterStatus] = useState<'all' | 'published' | 'draft'>('all')
  const [togglingResId, setTogglingResId] = useState<number | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const [cats, trms, cls, subjs, resPage] = await Promise.all([
          fetchAllResourceCategories(),
          fetchAllAcademicTerms(),
          fetchPublicClasses(),
          fetchSubjectsForClass(),
          token
            ? fetchAdminResources(token, { page: 1, perPage: 200 })
            : Promise.resolve({ data: [] as AcademicResource[] }),
        ])
        if (!active) return
        setCategories(cats)
        setTerms(trms)
        setClasses(cls)
        setSubjects(subjs)
        setResources(resPage.data)
      } catch (err) {
        if (!active) return
        showToast(
          withBang(err instanceof Error ? err.message : 'Failed to load admin resources'),
          'error',
        )
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [showToast, token])

  const openCreateCategory = useCallback(() => {
    const nextSort = categories.reduce((max, c) => Math.max(max, c.sort_order), 0) + 1
    setEditingCat(null)
    setCatName('')
    setCatSlug('')
    setCatSlugTouched(false)
    setCatPrice('0')
    setCatSort(String(nextSort))
    setCatActive(true)
    setCatDialogOpen(true)
  }, [categories])

  const openEditCategory = useCallback((cat: ResourceCategory) => {
    setEditingCat(cat)
    setCatName(cat.name)
    setCatSlug(cat.slug)
    setCatSlugTouched(true)
    setCatPrice(String(cat.price_ugx))
    setCatSort(String(cat.sort_order))
    setCatActive(cat.is_active)
    setCatDialogOpen(true)
  }, [])

  const saveCategory = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!token) {
      showToast('Authentication session missing. Please sign in again!', 'error')
      return
    }
    const name = catName.trim()
    const slug = (catSlug.trim() || toSlug(name)).trim()
    const price = Math.max(0, Number(catPrice) || 0)
    const sortOrder = Number(catSort) || 1
    if (!name || !slug) {
      showToast('Category name and slug are required!', 'error')
      return
    }

    setSavingCat(true)
    try {
      const payload = {
        name,
        slug,
        price_ugx: price,
        sort_order: sortOrder,
        is_active: catActive,
      }
      if (editingCat) {
        const updated = await updateResourceCategory(editingCat.id, payload, token)
        setCategories((prev) =>
          sortByOrder(prev.map((c) => (c.id === updated.id ? updated : c))),
        )
        showToast('Category updated!', 'success')
      } else {
        const created = await createResourceCategory(payload, token)
        setCategories((prev) => sortByOrder([...prev, created]))
        showToast('Category created!', 'success')
      }
      setCatDialogOpen(false)
    } catch (err) {
      showToast(
        withBang(err instanceof Error ? err.message : 'Could not save category'),
        'error',
      )
    } finally {
      setSavingCat(false)
    }
  }

  const toggleCategoryActive = async (cat: ResourceCategory) => {
    if (!token) return
    const next = !cat.is_active
    setTogglingCatId(cat.id)
    setCategories((prev) =>
      prev.map((c) => (c.id === cat.id ? { ...c, is_active: next } : c)),
    )
    try {
      const updated = await updateResourceCategory(cat.id, { is_active: next }, token)
      setCategories((prev) => prev.map((c) => (c.id === cat.id ? updated : c)))
      showToast(next ? 'Category activated!' : 'Category hidden!', 'success')
    } catch (err) {
      setCategories((prev) => prev.map((c) => (c.id === cat.id ? cat : c)))
      showToast(
        withBang(err instanceof Error ? err.message : 'Could not toggle category'),
        'error',
      )
    } finally {
      setTogglingCatId(null)
    }
  }

  const openCreateTerm = useCallback(() => {
    const nextSort = terms.reduce((max, t) => Math.max(max, t.sort_order), 0) + 1
    setEditingTerm(null)
    setTermName('')
    setTermSort(String(nextSort))
    setTermActive(true)
    setTermDialogOpen(true)
  }, [terms])

  const openEditTerm = useCallback((term: AcademicTerm) => {
    setEditingTerm(term)
    setTermName(term.name)
    setTermSort(String(term.sort_order))
    setTermActive(term.is_active)
    setTermDialogOpen(true)
  }, [])

  const saveTerm = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!token) {
      showToast('Authentication session missing. Please sign in again!', 'error')
      return
    }
    const name = termName.trim()
    const sortOrder = Number(termSort) || 1
    if (!name) {
      showToast('Term name is required!', 'error')
      return
    }

    setSavingTerm(true)
    try {
      const payload = { name, sort_order: sortOrder, is_active: termActive }
      if (editingTerm) {
        const updated = await updateAcademicTerm(editingTerm.id, payload, token)
        setTerms((prev) =>
          sortByOrder(prev.map((t) => (t.id === updated.id ? updated : t))),
        )
        showToast('Term updated!', 'success')
      } else {
        const created = await createAcademicTerm(payload, token)
        setTerms((prev) => sortByOrder([...prev, created]))
        showToast('Term created!', 'success')
      }
      setTermDialogOpen(false)
    } catch (err) {
      showToast(
        withBang(err instanceof Error ? err.message : 'Could not save term'),
        'error',
      )
    } finally {
      setSavingTerm(false)
    }
  }

  const toggleTermActive = async (term: AcademicTerm) => {
    if (!token) return
    const next = !term.is_active
    setTogglingTermId(term.id)
    setTerms((prev) =>
      prev.map((t) => (t.id === term.id ? { ...t, is_active: next } : t)),
    )
    try {
      const updated = await updateAcademicTerm(term.id, { is_active: next }, token)
      setTerms((prev) => prev.map((t) => (t.id === term.id ? updated : t)))
      showToast(next ? 'Term activated!' : 'Term deactivated!', 'success')
    } catch (err) {
      setTerms((prev) => prev.map((t) => (t.id === term.id ? term : t)))
      showToast(
        withBang(err instanceof Error ? err.message : 'Could not toggle term'),
        'error',
      )
    } finally {
      setTogglingTermId(null)
    }
  }

  const togglePublish = async (item: AcademicResource) => {
    if (!token) return
    setTogglingResId(item.id)
    try {
      const updated = await setTeacherResourcePublished(
        item.id,
        !item.is_published,
        token,
      )
      setResources((prev) => prev.map((r) => (r.id === item.id ? updated : r)))
      showToast(
        updated.is_published ? 'Resource published!' : 'Moved to draft!',
        'success',
      )
    } catch (err) {
      showToast(
        withBang(err instanceof Error ? err.message : 'Could not update status'),
        'error',
      )
    } finally {
      setTogglingResId(null)
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget || !token) return
    setDeleting(true)
    try {
      if (deleteTarget.kind === 'resource') {
        await deleteTeacherResource(deleteTarget.id, token)
        setResources((prev) => prev.filter((r) => r.id !== deleteTarget.id))
        showToast('Resource deleted!', 'success')
      } else if (deleteTarget.kind === 'category') {
        await deleteResourceCategory(deleteTarget.id, token)
        setCategories((prev) => prev.filter((c) => c.id !== deleteTarget.id))
        showToast('Category deleted!', 'success')
      } else {
        await deleteAcademicTerm(deleteTarget.id, token)
        setTerms((prev) => prev.filter((t) => t.id !== deleteTarget.id))
        showToast('Term deleted!', 'success')
      }
      setDeleteTarget(null)
    } catch (err) {
      showToast(
        withBang(err instanceof Error ? err.message : 'Could not delete item'),
        'error',
      )
    } finally {
      setDeleting(false)
    }
  }

  const { categoryCounts, termCounts, coverageRows } = useMemo(() => {
    const catMap = new Map<number, { total: number; published: number }>()
    const termMap = new Map<number, number>()
    const cellMap = new Map<string, number>()

    for (const r of resources) {
      const cStat = catMap.get(r.category_id) ?? { total: 0, published: 0 }
      cStat.total += 1
      if (r.is_published) cStat.published += 1
      catMap.set(r.category_id, cStat)

      termMap.set(r.term_id, (termMap.get(r.term_id) ?? 0) + 1)

      const key = `${r.class_id}:${r.category_id}`
      cellMap.set(key, (cellMap.get(key) ?? 0) + 1)
    }

    const subjByClass = new Map<number, number>()
    for (const s of subjects) {
      if (typeof s.class_id === 'number') {
        subjByClass.set(s.class_id, (subjByClass.get(s.class_id) ?? 0) + 1)
      }
    }

    const rows = classes.map((cls) => {
      let totalFiles = 0
      const perCategory = categories.map((cat) => {
        const count = cellMap.get(`${cls.id}:${cat.id}`) ?? 0
        totalFiles += count
        return { catId: cat.id, count }
      })
      return {
        cls,
        subjectCount: subjByClass.get(cls.id) ?? 0,
        totalFiles,
        perCategory,
      }
    })

    return { categoryCounts: catMap, termCounts: termMap, coverageRows: rows }
  }, [classes, subjects, categories, resources])

  const normalizedResources = useMemo(
    () =>
      resources.map((item) => ({
        item,
        haystack: [
          item.title,
          item.file_name,
          item.subject_name,
          item.class_name,
          item.category_name,
        ]
          .join(' ')
          .toLowerCase(),
      })),
    [resources],
  )

  const hasActiveResourceFilters = Boolean(
    search.trim() || filterCat || filterClass || filterTerm || filterStatus !== 'all',
  )

  const clearResourceFilters = useCallback(() => {
    setSearch('')
    setFilterCat('')
    setFilterClass('')
    setFilterTerm('')
    setFilterStatus('all')
  }, [])

  const filteredResources = useMemo(() => {
    const q = search.trim().toLowerCase()
    const out: AcademicResource[] = []
    for (const { item, haystack } of normalizedResources) {
      if (filterCat && String(item.category_id) !== filterCat) continue
      if (filterClass && String(item.class_id) !== filterClass) continue
      if (filterTerm && String(item.term_id) !== filterTerm) continue
      if (filterStatus === 'published' && !item.is_published) continue
      if (filterStatus === 'draft' && item.is_published) continue
      if (q && !haystack.includes(q)) continue
      out.push(item)
    }
    return out
  }, [normalizedResources, search, filterCat, filterClass, filterTerm, filterStatus])

  const tabs: ReadonlyArray<{
    id: AdminTab
    label: string
    count: number
    icon: typeof FolderOpen
  }> = [
    { id: 'categories', label: 'Categories', count: categories.length, icon: FolderOpen },
    { id: 'coverage', label: 'Classes', count: classes.length, icon: Layers },
    { id: 'terms', label: 'Terms', count: terms.length, icon: CalendarRange },
    { id: 'resources', label: 'Files', count: resources.length, icon: FileText },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              Resource Center
            </h1>
            <p className="text-sm text-muted-foreground">
              Manage resources.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {tab === 'categories' && (
              <Button type="button" size="sm" onClick={openCreateCategory}>
                <Plus className="h-4 w-4" />
                Category
              </Button>
            )}
            {tab === 'terms' && (
              <Button type="button" size="sm" onClick={openCreateTerm}>
                <Plus className="h-4 w-4" />
                New Term
              </Button>
            )}
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Admin Resource Center"
          className="grid w-full grid-cols-2 sm:grid-cols-4"
        >
          {tabs.map(({ id, label, count, icon: Icon }) => {
            const active = tab === id
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(id)}
                className={cn(
                  'flex items-center justify-center px-3 py-2.5 text-sm font-semibold transition',
                  active
                    ? 'text-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <span className="relative inline-flex items-center gap-2 pb-1">
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{label}</span>
                  <span className="text-xs font-medium text-muted-foreground tabular-nums">
                    ({count})
                  </span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-0 h-[2px] rounded-full bg-current"
                      style={{ left: '-20%', right: '-20%' }}
                    />
                  )}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {!token && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-900 dark:text-amber-200">
          Authentication session missing. Sign in again to save changes or load protected resources.
        </div>
      )}

      {loading ? (
        <PageSkeleton variant="list" className="px-0 py-0" />
      ) : (
        <>
          {tab === 'categories' && (
            <Card className="overflow-hidden">
              {categories.length === 0 ? (
                <CardContent className="py-12 text-center text-sm text-muted-foreground">
                  No categories yet. Click New Category to add one.
                </CardContent>
              ) : (
                <div className="divide-y divide-border">
                  {categories.map((cat) => {
                    const cStat = categoryCounts.get(cat.id) ?? {
                      total: 0,
                      published: 0,
                    }
                    const inUse = cStat.total > 0
                    return (
                      <div
                        key={cat.id}
                        className="flex flex-col gap-3 p-4 transition-colors hover:bg-muted/20 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-foreground">
                              {cat.name}
                            </span>
                            <code className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                              {cat.slug}
                            </code>
                            <span
                              className={cn(
                                'rounded-full px-2.5 py-0.5 text-[11px] font-medium',
                                cat.is_active ? STATUS_BADGE.active : STATUS_BADGE.inactive,
                              )}
                            >
                              {cat.is_active ? 'Active' : 'Hidden'}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground tabular-nums">
                            {cat.price_ugx === 0
                              ? 'Free'
                              : `UGX ${cat.price_ugx.toLocaleString()}`}{' '}
                            · Order #{cat.sort_order} · {cStat.total} files (
                            {cStat.published} published)
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => openEditCategory(cat)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={togglingCatId === cat.id}
                            onClick={() => void toggleCategoryActive(cat)}
                          >
                            {togglingCatId === cat.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : cat.is_active ? (
                              <Lock className="h-3.5 w-3.5" />
                            ) : (
                              <Check className="h-3.5 w-3.5" />
                            )}
                            {cat.is_active ? 'Hide' : 'Activate'}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={inUse}
                            title={
                              inUse
                                ? 'In use by existing resources'
                                : `Delete ${cat.name}`
                            }
                            aria-label={`Delete ${cat.name}`}
                            onClick={() =>
                              setDeleteTarget({
                                kind: 'category',
                                id: cat.id,
                                label: cat.name,
                              })
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </Card>
          )}

          {tab === 'coverage' && (
            <div className="space-y-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-muted-foreground">
                  File counts per class and category based on existing classes and subjects.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href="/admin/classes"
                    className="inline-flex h-9 items-center rounded-md border border-border bg-background px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted"
                  >
                    Manage Classes
                  </Link>
                  <Link
                    href="/admin/subjects"
                    className="inline-flex h-9 items-center rounded-md border border-border bg-background px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted"
                  >
                    Manage Subjects
                  </Link>
                </div>
              </div>

              <Card className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="sticky left-0 z-10 bg-muted/90 px-4 py-3 font-semibold backdrop-blur-sm">
                        Class
                      </th>
                      <th className="px-4 py-3 font-semibold tabular-nums">Subjects</th>
                      {categories.map((cat) => (
                        <th key={cat.id} className="px-4 py-3 font-semibold whitespace-nowrap">
                          {cat.name}
                        </th>
                      ))}
                      <th className="px-4 py-3 font-semibold text-right tabular-nums">
                        Total
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {coverageRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={categories.length + 3}
                          className="px-4 py-10 text-center text-sm text-muted-foreground"
                        >
                          No classes found.
                        </td>
                      </tr>
                    ) : (
                      coverageRows.map(({ cls, subjectCount, totalFiles, perCategory }) => (
                        <tr key={cls.id} className="transition-colors hover:bg-muted/20">
                          <td className="sticky left-0 z-10 bg-card px-4 py-3 font-medium text-foreground">
                            {cls.name}
                          </td>
                          <td className="px-4 py-3 text-muted-foreground tabular-nums">
                            {subjectCount}
                          </td>
                          {perCategory.map((cell) => (
                            <td key={cell.catId} className="px-4 py-3 tabular-nums">
                              <span
                                className={cn(
                                  'inline-flex min-w-[1.75rem] justify-center rounded-full px-2 py-0.5 text-xs font-medium',
                                  cell.count > 0
                                    ? STATUS_BADGE.active
                                    : 'text-muted-foreground/50',
                                )}
                              >
                                {cell.count}
                              </span>
                            </td>
                          ))}
                          <td className="px-4 py-3 text-right font-semibold text-foreground tabular-nums">
                            {totalFiles}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </Card>
            </div>
          )}

          {tab === 'terms' && (
            <Card className="overflow-hidden">
              {terms.length === 0 ? (
                <CardContent className="py-12 text-center text-sm text-muted-foreground">
                  No academic terms yet. Click New Term to add one.
                </CardContent>
              ) : (
                <div className="divide-y divide-border">
                  {terms.map((term) => {
                    const fileCount = termCounts.get(term.id) ?? 0
                    const inUse = fileCount > 0
                    return (
                      <div
                        key={term.id}
                        className="flex flex-col gap-3 p-4 transition-colors hover:bg-muted/20 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-foreground">
                              {term.name}
                            </span>
                            <span
                              className={cn(
                                'rounded-full px-2.5 py-0.5 text-[11px] font-medium',
                                term.is_active ? STATUS_BADGE.active : STATUS_BADGE.inactive,
                              )}
                            >
                              {term.is_active ? 'Active' : 'Inactive'}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground tabular-nums">
                            Order #{term.sort_order} · {fileCount} files
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => openEditTerm(term)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={togglingTermId === term.id}
                            onClick={() => void toggleTermActive(term)}
                          >
                            {togglingTermId === term.id && (
                              <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                            )}
                            {term.is_active ? 'Deactivate' : 'Activate'}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={inUse}
                            title={
                              inUse
                                ? 'In use by existing resources'
                                : `Delete ${term.name}`
                            }
                            aria-label={`Delete ${term.name}`}
                            onClick={() =>
                              setDeleteTarget({
                                kind: 'term',
                                id: term.id,
                                label: term.name,
                              })
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </Card>
          )}

          {tab === 'resources' && (
            <div className="space-y-4">
              <Card className="p-3 sm:p-4">
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
                  <div className="relative sm:col-span-2">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search title, file, subject..."
                      className="pl-8 pr-8"
                    />
                    {search && (
                      <button
                        type="button"
                        onClick={() => setSearch('')}
                        aria-label="Clear search"
                        className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-muted"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <select
                    aria-label="Filter by category"
                    value={filterCat}
                    onChange={(e) => setFilterCat(e.target.value)}
                    className="h-10 rounded-md border border-border bg-background px-3 text-sm"
                  >
                    <option value="">All categories</option>
                    {categories.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Filter by class"
                    value={filterClass}
                    onChange={(e) => setFilterClass(e.target.value)}
                    className="h-10 rounded-md border border-border bg-background px-3 text-sm"
                  >
                    <option value="">All classes</option>
                    {classes.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Filter by term"
                    value={filterTerm}
                    onChange={(e) => setFilterTerm(e.target.value)}
                    className="h-10 rounded-md border border-border bg-background px-3 text-sm"
                  >
                    <option value="">All terms</option>
                    {terms.map((t) => (
                      <option key={t.id} value={String(t.id)}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Filter by status"
                    value={filterStatus}
                    onChange={(e) =>
                      setFilterStatus(e.target.value as 'all' | 'published' | 'draft')
                    }
                    className="h-10 rounded-md border border-border bg-background px-3 text-sm"
                  >
                    <option value="all">All statuses</option>
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                  </select>
                </div>

                {hasActiveResourceFilters && (
                  <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5 text-xs text-muted-foreground">
                    <span className="tabular-nums">
                      Showing {filteredResources.length} of {resources.length} files
                    </span>
                    <button
                      type="button"
                      onClick={clearResourceFilters}
                      className="font-medium text-foreground hover:underline"
                    >
                      Reset filters
                    </button>
                  </div>
                )}
              </Card>

              <Card className="overflow-hidden">
                <div className="divide-y divide-border">
                  {filteredResources.length === 0 ? (
                    <CardContent className="py-12 text-center text-sm text-muted-foreground">
                      No matching files found.
                    </CardContent>
                  ) : (
                    filteredResources.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-col gap-3 p-4 transition-colors hover:bg-muted/20 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate font-semibold text-foreground">
                              {item.title}
                            </span>
                            <span
                              className={cn(
                                'rounded-full px-2.5 py-0.5 text-[11px] font-medium',
                                item.is_published ? STATUS_BADGE.active : STATUS_BADGE.inactive,
                              )}
                            >
                              {item.is_published ? 'Published' : 'Draft'}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {item.category_name} · {item.class_name} ·{' '}
                            {item.term_name} · {item.subject_name} ·{' '}
                            <span className="tabular-nums">
                              {formatFileSize(item.file_size_bytes)}
                            </span>
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={togglingResId === item.id}
                            onClick={() => void togglePublish(item)}
                          >
                            {togglingResId === item.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : item.is_published ? (
                              <Globe className="h-3.5 w-3.5" />
                            ) : (
                              <Lock className="h-3.5 w-3.5" />
                            )}
                            {item.is_published ? 'Unpublish' : 'Publish'}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setDeleteTarget({
                                kind: 'resource',
                                id: item.id,
                                label: item.title,
                              })
                            }
                            aria-label={`Delete ${item.title}`}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </Card>
            </div>
          )}
        </>
      )}

      <Dialog open={catDialogOpen} onOpenChange={setCatDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingCat ? 'Edit Category' : 'New Category'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={saveCategory} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="cat-name" className="text-sm font-medium">
                Name
              </label>
              <Input
                id="cat-name"
                value={catName}
                onChange={(e) => {
                  const nextName = e.target.value
                  setCatName(nextName)
                  if (!editingCat && !catSlugTouched) {
                    setCatSlug(toSlug(nextName))
                  }
                }}
                placeholder="e.g. Schemes of Work"
                required
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="cat-slug" className="text-sm font-medium">
                Slug
              </label>
              <Input
                id="cat-slug"
                value={catSlug}
                onChange={(e) => {
                  setCatSlugTouched(true)
                  setCatSlug(toSlug(e.target.value))
                }}
                placeholder="schemes_of_work"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="cat-price" className="text-sm font-medium">
                  Price (UGX)
                </label>
                <Input
                  id="cat-price"
                  type="number"
                  min={0}
                  value={catPrice}
                  onChange={(e) => setCatPrice(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="cat-sort" className="text-sm font-medium">
                  Sort Order
                </label>
                <Input
                  id="cat-sort"
                  type="number"
                  min={1}
                  value={catSort}
                  onChange={(e) => setCatSort(e.target.value)}
                  required
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={catActive}
                onChange={(e) => setCatActive(e.target.checked)}
              />
              Active (visible to teachers &amp; public)
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCatDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingCat}>
                {savingCat && <Loader2 className="h-4 w-4 animate-spin" />}
                Save
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={termDialogOpen} onOpenChange={setTermDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingTerm ? 'Edit Term' : 'New Term'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={saveTerm} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="term-name" className="text-sm font-medium">
                Name
              </label>
              <Input
                id="term-name"
                value={termName}
                onChange={(e) => setTermName(e.target.value)}
                placeholder="e.g. Term I"
                required
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="term-sort" className="text-sm font-medium">
                Sort Order
              </label>
              <Input
                id="term-sort"
                type="number"
                min={1}
                value={termSort}
                onChange={(e) => setTermSort(e.target.value)}
                required
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={termActive}
                onChange={(e) => setTermActive(e.target.checked)}
              />
              Active
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setTermDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingTerm}>
                {savingTerm && <Loader2 className="h-4 w-4 animate-spin" />}
                Save
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && !deleting && setDeleteTarget(null)}
        title={
          deleteTarget?.kind === 'category'
            ? 'Delete category'
            : deleteTarget?.kind === 'term'
              ? 'Delete term'
              : 'Delete file'
        }
        description={
          deleteTarget?.kind === 'category'
            ? `Delete "${deleteTarget.label}"? Fails if resources still reference it.`
            : deleteTarget?.kind === 'term'
              ? `Delete "${deleteTarget.label}"? Fails if resources still reference it.`
              : `This permanently removes "${deleteTarget?.label ?? 'this file'}" and its metadata.`
        }
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </div>
  )
}