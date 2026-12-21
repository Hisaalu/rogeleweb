'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  Eye,
  FolderOpen,
  Globe,
  Loader2,
  Lock,
  Pencil,
  Receipt,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PageSkeleton } from '@/components/ui/page-skeleton'
import { Select } from '@/components/ui/select'
import { useToast } from '@/components/ui/toast-provider'
import { ResourceBulkUpload } from './resource-bulk-upload'
import {
  apiUrl,
  bulkUploadResources,
  deleteTeacherResource,
  fetchAcademicTerms,
  fetchResourceCategories,
  fetchTeacherPurchases,
  fetchTeacherResources,
  getResourcePreviewUrl,
  replaceTeacherResourceFile,
  runSequentialDownloads,
  setTeacherResourcePublished,
  updateTeacherResource,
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

  const [classes, setClasses] = useState<ClassOption[]>([])
  const [terms, setTerms] = useState<AcademicTerm[]>([])
  const [categories, setCategories] = useState<ResourceCategory[]>([])
  const [editSubjects, setEditSubjects] = useState<SubjectOption[]>([])
  const [loadingEditSubjects, setLoadingEditSubjects] = useState(false)

  const [previewTarget, setPreviewTarget] = useState<AcademicResource | null>(null)
  const [deleteTargetId, setDeleteTargetId] = useState<number | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [togglingId, setTogglingId] = useState<number | null>(null)

  const [editingResource, setEditingResource] = useState<AcademicResource | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [editCategoryId, setEditCategoryId] = useState<number>(0)
  const [editClassId, setEditClassId] = useState<number>(0)
  const [editTermId, setEditTermId] = useState<number>(0)
  const [editSubjectId, setEditSubjectId] = useState<number>(0)
  const [editPublished, setEditPublished] = useState(false)
  const [savingEdit, setSavingEdit] = useState(false)

  const [replaceTarget, setReplaceTarget] = useState<AcademicResource | null>(null)
  const [replacementFile, setReplacementFile] = useState<File | null>(null)
  const [replacingFile, setReplacingFile] = useState(false)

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
          fetchTeacherResources(authToken, { page: 1, perPage: 100 }),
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

  async function openEditModal(item: AcademicResource) {
    setEditingResource(item)
    setEditTitle(item.title)
    setEditDescription(item.description ?? '')
    setEditCategoryId(item.category_id)
    setEditClassId(item.class_id)
    setEditTermId(item.term_id)
    setEditSubjectId(item.subject_id)
    setEditPublished(item.is_published)

    setLoadingEditSubjects(true)
    try {
      const subs = await loadSubjectsForClass(item.class_id)
      setEditSubjects(subs)
    } finally {
      setLoadingEditSubjects(false)
    }
  }

  async function handleEditClassChange(classId: number) {
    setEditClassId(classId)
    setEditSubjectId(0)
    setLoadingEditSubjects(true)
    try {
      const subs = await loadSubjectsForClass(classId)
      setEditSubjects(subs)
      setEditSubjectId(subs[0]?.id ?? 0)
    } finally {
      setLoadingEditSubjects(false)
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault()
    if (!editingResource) return
    if (!token) {
      showToast('Authentication session missing. Please sign in again.', 'error')
      return
    }
    setSavingEdit(true)
    try {
      const updated = await updateTeacherResource(
        editingResource.id,
        {
          title: editTitle.trim(),
          description: editDescription.trim() || null,
          category_id: editCategoryId,
          class_id: editClassId,
          term_id: editTermId,
          subject_id: editSubjectId,
          is_published: editPublished,
        },
        token,
      )
      setResources((prev) => prev.map((r) => (r.id === updated.id ? updated : r)))
      setEditingResource(null)
      showToast('Resource updated', 'success')
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not update resource',
        'error',
      )
    } finally {
      setSavingEdit(false)
    }
  }

  async function handleReplaceFileSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!replaceTarget || !replacementFile) return
    if (!token) {
      showToast('Authentication session missing. Please sign in again.', 'error')
      return
    }
    setReplacingFile(true)
    try {
      const updated = await replaceTeacherResourceFile(
        replaceTarget.id,
        replacementFile,
        token,
      )
      setResources((prev) => prev.map((r) => (r.id === updated.id ? updated : r)))
      setReplaceTarget(null)
      setReplacementFile(null)
      showToast('Resource file replaced', 'success')
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not replace file',
        'error',
      )
    } finally {
      setReplacingFile(false)
    }
  }

  async function handleDeleteAndReupload() {
    if (!replaceTarget || !replacementFile) return
    if (!token) {
      showToast('Authentication session missing. Please sign in again.', 'error')
      return
    }
    setReplacingFile(true)
    try {
      await deleteTeacherResource(replaceTarget.id, token)
      const [created] = await bulkUploadResources(
        [
          {
            file: replacementFile,
            meta: {
              title: replaceTarget.title,
              description: replaceTarget.description ?? undefined,
              category_id: replaceTarget.category_id,
              class_id: replaceTarget.class_id,
              term_id: replaceTarget.term_id,
              subject_id: replaceTarget.subject_id,
              is_published: replaceTarget.is_published,
            },
          },
        ],
        token,
      )
      setResources((prev) => [
        ...(created ? [created] : []),
        ...prev.filter((r) => r.id !== replaceTarget.id),
      ])
      setReplaceTarget(null)
      setReplacementFile(null)
      showToast('Deleted old resource and re-uploaded file', 'success')
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Delete and re-upload failed',
        'error',
      )
    } finally {
      setReplacingFile(false)
    }
  }

  async function handleTogglePublish(item: AcademicResource) {
    if (!token) {
      showToast('Authentication session missing. Please sign in again.', 'error')
      return
    }
    setTogglingId(item.id)
    try {
      const updated = await setTeacherResourcePublished(
        item.id,
        !item.is_published,
        token,
      )
      setResources((prev) => prev.map((r) => (r.id === item.id ? updated : r)))
      showToast(
        updated.is_published ? 'Resource published' : 'Resource moved to draft',
        'success',
      )
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not update publish status',
        'error',
      )
    } finally {
      setTogglingId(null)
    }
  }

  async function handleConfirmDelete() {
    if (!token || deleteTargetId === null) {
      showToast('Authentication session missing. Please sign in again.', 'error')
      return
    }
    setDeleting(true)
    try {
      await deleteTeacherResource(deleteTargetId, token)
      setResources((prev) => prev.filter((r) => r.id !== deleteTargetId))
      setDeleteTargetId(null)
      showToast('Resource deleted', 'success')
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not delete resource',
        'error',
      )
    } finally {
      setDeleting(false)
    }
  }

  const headerActions = (
    <div className="flex items-center gap-1.5">
      <Button
        type="button"
        size="sm"
        variant={tab === 'manage' ? 'primary' : 'outline'}
        onClick={() => setTab('manage')}
      >
        {resources.length}
      </Button>
      <Button
        type="button"
        size="sm"
        variant={tab === 'upload' ? 'primary' : 'outline'}
        onClick={() => setTab('upload')}
        aria-label="Bulk upload"
      >
        <Upload className="h-3.5 w-3.5" />
      </Button>
      <Button
        type="button"
        size="sm"
        variant={tab === 'purchases' ? 'primary' : 'outline'}
        onClick={() => setTab('purchases')}
      >
        <Receipt className="h-3.5 w-3.5" />
        {purchases.length}
      </Button>
    </div>
  )

  return (
    <>
      <PageHeader
        title="Resources"
        fallbackHref="/teacher/lessons"
        action={headerActions}
      />

      <div className="mx-auto max-w-6xl space-y-6 px-3 py-5 sm:px-5 sm:py-6">
        {!loading && !token && (
          <Card className="border-destructive/50 bg-destructive/10">
            <CardContent className="py-3 text-sm text-destructive">
              Session expired or missing. Please sign in again to upload or manage resources.
            </CardContent>
          </Card>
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

        {tab === 'manage' &&
          (loading ? (
            <PageSkeleton variant="list" className="px-0 py-0" />
          ) : resources.length === 0 ? (
            <EmptyState
              icon={FolderOpen}
              title="No resources"
              action={
                <Button type="button" variant="primary" onClick={() => setTab('upload')}>
                  <Upload className="h-4 w-4" />
                </Button>
              }
            />
          ) : (
            <Card className="overflow-hidden">
              <div className="divide-y divide-border">
                {resources.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-4 p-4"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate font-semibold text-foreground">{item.title}</p>
                        <span className="rounded-sm bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                          {item.is_published ? 'Published' : 'Draft'}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {item.category_name} · {item.class_name} · {item.term_name} · {item.subject_name} · {item.file_name}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setPreviewTarget(item)}
                        aria-label="Preview resource"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => openEditModal(item)}
                        aria-label="Edit resource"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setReplacementFile(null)
                          setReplaceTarget(item)
                        }}
                        aria-label="Replace file"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={togglingId === item.id}
                        onClick={() => handleTogglePublish(item)}
                        aria-label={item.is_published ? 'Move to draft' : 'Publish resource'}
                      >
                        {item.is_published ? (
                          <Globe className="h-3.5 w-3.5" />
                        ) : (
                          <Lock className="h-3.5 w-3.5" />
                        )}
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
                ))}
              </div>
            </Card>
          ))}

        {tab === 'purchases' && (
          <div className="space-y-4">
            {purchases.length === 0 ? (
              <EmptyState icon={Receipt} title="No orders" />
            ) : (
              purchases.map((ord) => (
                <Card key={ord.order_ref}>
                  <CardContent className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-foreground">{ord.order_ref}</p>
                      <p className="text-xs text-muted-foreground">
                        {ord.status.toUpperCase()} · {ord.total_ugx.toLocaleString()}
                      </p>
                    </div>
                    {ord.status === 'paid' && ord.items.length > 0 && (
                      <Button
                        type="button"
                        size="sm"
                        variant="primary"
                        onClick={() => runSequentialDownloads(ord.items, () => {})}
                      >
                        {ord.items.length}
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        )}

        <Dialog
          open={previewTarget !== null}
          onOpenChange={(open) => !open && setPreviewTarget(null)}
        >
          <DialogContent className="flex h-[82vh] max-w-4xl flex-col p-0">
            <DialogHeader className="border-b border-border px-5 py-3.5">
              <DialogTitle className="text-sm">{previewTarget?.title ?? 'Preview'}</DialogTitle>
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

        <Dialog
          open={editingResource !== null}
          onOpenChange={(open) => !open && !savingEdit && setEditingResource(null)}
        >
          <DialogContent className="max-w-lg">
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle>Edit Resource</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="edit-title">Title</Label>
                <Input
                  id="edit-title"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="edit-category">Category</Label>
                  <Select
                    id="edit-category"
                    value={editCategoryId}
                    onChange={(e) => setEditCategoryId(Number(e.target.value))}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="edit-term">Term</Label>
                  <Select
                    id="edit-term"
                    value={editTermId}
                    onChange={(e) => setEditTermId(Number(e.target.value))}
                  >
                    {terms.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="edit-class">Class</Label>
                  <Select
                    id="edit-class"
                    value={editClassId}
                    onChange={(e) => handleEditClassChange(Number(e.target.value))}
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="edit-subject">Subject</Label>
                  <Select
                    id="edit-subject"
                    disabled={loadingEditSubjects || !editClassId}
                    value={editSubjectId}
                    onChange={(e) => setEditSubjectId(Number(e.target.value))}
                  >
                    {editSubjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-description">Description</Label>
                <Input
                  id="edit-description"
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-foreground">
                <input
                  type="checkbox"
                  checked={editPublished}
                  onChange={(e) => setEditPublished(e.target.checked)}
                  className="h-4 w-4 rounded-sm border-input"
                  style={{ accentColor: 'var(--brand-accent)' }}
                />
                Published
              </label>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  disabled={savingEdit}
                  onClick={() => setEditingResource(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={savingEdit}>
                  {savingEdit ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        <Dialog
          open={replaceTarget !== null}
          onOpenChange={(open) => !open && !replacingFile && setReplaceTarget(null)}
        >
          <DialogContent className="max-w-lg">
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle>Replace File</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleReplaceFileSubmit} className="space-y-4">
              <p className="text-xs text-muted-foreground">
                Current file:{' '}
                <span className="font-medium text-foreground">{replaceTarget?.file_name}</span>
              </p>
              <div className="space-y-1.5">
                <Label htmlFor="replace-file-input">New file</Label>
                <Input
                  id="replace-file-input"
                  type="file"
                  required
                  onChange={(e) => setReplacementFile(e.target.files?.[0] ?? null)}
                />
              </div>
              <DialogFooter className="flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={replacingFile}
                  onClick={() => setReplaceTarget(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={replacingFile || !replacementFile}
                  onClick={handleDeleteAndReupload}
                >
                  {replacingFile ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <Trash2 className="h-4 w-4 text-destructive" />
                      Delete &amp; Re-upload
                    </>
                  )}
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={replacingFile || !replacementFile}
                >
                  {replacingFile ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <RefreshCw className="h-4 w-4" />
                      Replace
                    </>
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        <ConfirmDialog
          open={deleteTargetId !== null}
          onOpenChange={(open) => !open && !deleting && setDeleteTargetId(null)}
          title="Delete resource"
          description="This permanently removes the file and metadata."
          confirmLabel="Delete"
          destructive
          loading={deleting}
          onConfirm={handleConfirmDelete}
        />
      </div>
    </>
  )
}