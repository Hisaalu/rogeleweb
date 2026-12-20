'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpen,
  Copy,
  FileText,
  FileUp,
  FolderOpen,
  GraduationCap,
  Layers,
  Loader2,
  Trash2,
  Upload,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { useToast } from '@/components/ui/toast-provider'
import {
  apiUrl,
  bulkUploadResources,
  fetchAcademicTerms,
  fetchResourceCategories,
  type AcademicResource,
  type AcademicTerm,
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

interface UploadRow {
  id: string
  file: File
  title: string
  description: string
  categoryId: number
  classId: number
  termId: number
  subjectId: number
  isPublished: boolean
  subjects: SubjectOption[]
  loadingSubjects: boolean
}

function stripExtension(name: string): string {
  return name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim()
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function ResourceBulkUpload({
  bearerToken,
  onUploaded,
}: {
  bearerToken: string
  onUploaded: (created: AcademicResource[]) => void
}) {
  const { showToast } = useToast()
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [classes, setClasses] = useState<ClassOption[]>([])
  const [terms, setTerms] = useState<AcademicTerm[]>([])
  const [categories, setCategories] = useState<ResourceCategory[]>([])
  const [rows, setRows] = useState<UploadRow[]>([])
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let active = true
    async function loadMeta() {
      try {
        const [classesRes, termsData, catsData] = await Promise.all([
          fetch(apiUrl('/api/v1/config/classes'), { cache: 'no-store' }),
          fetchAcademicTerms(false),
          fetchResourceCategories(false),
        ])
        if (!classesRes.ok) throw new Error('Failed to load classes')
        const classesJson = await classesRes.json()
        const classList: ClassOption[] = Array.isArray(classesJson)
          ? classesJson
          : Array.isArray(classesJson?.data)
            ? classesJson.data
            : []
        if (!active) return
        setClasses(classList)
        setTerms(termsData)
        setCategories(catsData)
      } catch (err) {
        if (active) {
          showToast(
            err instanceof Error ? err.message : 'Failed to load form options',
            'error',
          )
        }
      }
    }
    loadMeta()
    return () => {
      active = false
    }
  }, [showToast])

  async function loadSubjectsForClass(classId: number): Promise<SubjectOption[]> {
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
  }

  async function handleFilesSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const fileList = e.target.files
    if (!fileList || fileList.length === 0) return

    const defaultClassId = classes[0]?.id ?? 0
    const defaultTermId = terms[0]?.id ?? 0
    const defaultCategoryId = categories[0]?.id ?? 0
    const defaultSubjects = await loadSubjectsForClass(defaultClassId)
    const defaultSubjectId = defaultSubjects[0]?.id ?? 0

    const incoming: UploadRow[] = Array.from(fileList).map((file, idx) => ({
      id: `${Date.now()}-${idx}-${file.name}`,
      file,
      title: stripExtension(file.name) || file.name,
      description: '',
      categoryId: defaultCategoryId,
      classId: defaultClassId,
      termId: defaultTermId,
      subjectId: defaultSubjectId,
      isPublished: true,
      subjects: defaultSubjects,
      loadingSubjects: false,
    }))

    setRows((prev) => [...prev, ...incoming])
    e.target.value = ''
  }

  async function handleClassChange(rowId: string, classId: number) {
    setRows((prev) =>
      prev.map((r) =>
        r.id === rowId ? { ...r, classId, subjectId: 0, loadingSubjects: true } : r,
      ),
    )
    const subs = await loadSubjectsForClass(classId)
    setRows((prev) =>
      prev.map((r) =>
        r.id === rowId
          ? { ...r, subjects: subs, subjectId: subs[0]?.id ?? 0, loadingSubjects: false }
          : r,
      ),
    )
  }

  function handleApplyFirstToAll() {
    const first = rows[0]
    if (!first) return
    setRows((prev) =>
      prev.map((r, idx) =>
        idx === 0
          ? r
          : {
              ...r,
              categoryId: first.categoryId,
              classId: first.classId,
              termId: first.termId,
              subjectId: first.subjectId,
              subjects: first.subjects,
              isPublished: first.isPublished,
            },
      ),
    )
    showToast('Applied row 1 assignment to all files', 'success')
  }

  const totalBytes = useMemo(
    () => rows.reduce((sum, r) => sum + r.file.size, 0),
    [rows],
  )

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (rows.length === 0) return

    for (const r of rows) {
      if (!r.title.trim() || !r.categoryId || !r.classId || !r.termId || !r.subjectId) {
        showToast(
          `Complete category, class, term, subject, and title for "${r.file.name}".`,
          'error',
        )
        return
      }
    }

    setSubmitting(true)
    try {
      const created = await bulkUploadResources(
        rows.map((r) => ({
          file: r.file,
          meta: {
            title: r.title.trim(),
            description: r.description.trim() || undefined,
            category_id: r.categoryId,
            class_id: r.classId,
            term_id: r.termId,
            subject_id: r.subjectId,
            is_published: r.isPublished,
          },
        })),
        bearerToken,
      )
      setRows([])
      showToast(`Uploaded ${created.length} resource(s)`, 'success')
      onUploaded(created)
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Bulk upload failed',
        'error',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-base">
              <FileUp size={18} style={{ color: 'var(--brand-accent)' }} />
              Bulk Upload Resources
            </CardTitle>
            <CardDescription>
              Attach multiple documents and configure each item before uploading.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {rows.length > 1 && (
              <Button type="button" variant="outline" size="sm" onClick={handleApplyFirstToAll}>
                <Copy size={14} />
                Copy Row 1 to All
              </Button>
            )}
            <Button
              type="button"
              variant="primary"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={15} />
              Choose Files
            </Button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            onChange={handleFilesSelected}
            className="hidden"
          />
        </CardHeader>

        {rows.length > 0 && (
          <CardContent className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs text-muted-foreground">
            <span>
              {rows.length} file(s) · {formatFileSize(totalBytes)}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setRows([])}
            >
              Clear Queue
            </Button>
          </CardContent>
        )}
      </Card>

      {rows.length === 0 ? (
        <EmptyState
          icon={FolderOpen}
          title="No files queued"
          description="Select one or more documents to assign their class, term, subject, and category."
          action={
            <Button
              type="button"
              variant="primary"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={15} />
              Choose Files
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {rows.map((row, idx) => (
            <Card key={row.id}>
              <CardHeader className="flex flex-row items-center justify-between gap-3 py-3">
                <div className="flex min-w-0 items-center gap-2.5 rounded-md bg-muted px-3 py-1.5 text-xs">
                  <FileText size={14} style={{ color: 'var(--brand-accent)' }} />
                  <span className="truncate font-medium text-foreground">
                    #{idx + 1} · {row.file.name}
                  </span>
                  <span className="shrink-0 text-muted-foreground">
                    {formatFileSize(row.file.size)}
                  </span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setRows((prev) => prev.filter((item) => item.id !== row.id))}
                  aria-label="Remove file"
                >
                  <Trash2 size={15} style={{ color: 'var(--danger-fg)' }} />
                </Button>
              </CardHeader>

              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
                  <div className="space-y-1.5 lg:col-span-2">
                    <Label htmlFor={`title-${row.id}`}>Title</Label>
                    <Input
                      id={`title-${row.id}`}
                      required
                      type="text"
                      value={row.title}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((r) => (r.id === row.id ? { ...r, title: e.target.value } : r)),
                        )
                      }
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor={`cat-${row.id}`} className="flex items-center gap-1.5">
                      <Layers size={13} style={{ color: 'var(--brand-accent)' }} />
                      Category
                    </Label>
                    <Select
                      id={`cat-${row.id}`}
                      value={row.categoryId}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((r) =>
                            r.id === row.id ? { ...r, categoryId: Number(e.target.value) } : r,
                          ),
                        )
                      }
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor={`term-${row.id}`}>Term</Label>
                    <Select
                      id={`term-${row.id}`}
                      value={row.termId}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((r) =>
                            r.id === row.id ? { ...r, termId: Number(e.target.value) } : r,
                          ),
                        )
                      }
                    >
                      <option value="">Select term</option>
                      {terms.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor={`class-${row.id}`} className="flex items-center gap-1.5">
                      <GraduationCap size={13} style={{ color: 'var(--brand-accent)' }} />
                      Class
                    </Label>
                    <Select
                      id={`class-${row.id}`}
                      value={row.classId}
                      onChange={(e) => handleClassChange(row.id, Number(e.target.value))}
                    >
                      <option value="">Select class</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor={`subject-${row.id}`} className="flex items-center gap-1.5">
                      <BookOpen size={13} style={{ color: 'var(--brand-accent)' }} />
                      Subject
                    </Label>
                    <Select
                      id={`subject-${row.id}`}
                      disabled={row.loadingSubjects || !row.classId}
                      value={row.subjectId}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((r) =>
                            r.id === row.id ? { ...r, subjectId: Number(e.target.value) } : r,
                          ),
                        )
                      }
                    >
                      <option value="">
                        {row.loadingSubjects
                          ? 'Loading...'
                          : row.classId
                            ? 'Select subject'
                            : 'Select class first'}
                      </option>
                      {row.subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="space-y-1.5 lg:col-span-2">
                    <Label htmlFor={`desc-${row.id}`}>Description</Label>
                    <Input
                      id={`desc-${row.id}`}
                      type="text"
                      value={row.description}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((r) =>
                            r.id === row.id ? { ...r, description: e.target.value } : r,
                          ),
                        )
                      }
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    checked={row.isPublished}
                    onChange={(e) =>
                      setRows((prev) =>
                        prev.map((r) =>
                          r.id === row.id ? { ...r, isPublished: e.target.checked } : r,
                        ),
                      )
                    }
                    className="h-4 w-4 rounded-sm border-input"
                    style={{ accentColor: 'var(--brand-accent)' }}
                  />
                  Publish immediately
                </label>
              </CardContent>
            </Card>
          ))}

          <div className="flex justify-end border-t border-border pt-4">
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  Uploading ({rows.length})
                </>
              ) : (
                <>
                  <Upload size={15} />
                  Upload ({rows.length})
                </>
              )}
            </Button>
          </div>
        </div>
      )}
    </form>
  )
}