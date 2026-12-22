'use client'

import { useEffect, useState } from 'react'
import { Loader2, RefreshCw, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import type {
  AcademicResource,
  AcademicTerm,
  ResourceCategory,
} from '@/lib/resources.client'

interface Option {
  id: number
  name: string
}

interface ResourceEditDialogProps {
  resource: AcademicResource | null
  initialTab: 'details' | 'file'
  busy: boolean
  savingDetails: boolean
  replacingFile: boolean
  classes: Option[]
  terms: AcademicTerm[]
  categories: ResourceCategory[]
  subjects: Option[]
  loadingSubjects: boolean
  replacementFile: File | null
  confirmDeleteReupload: boolean
  formatFileSize: (bytes: number) => string
  onClassChange: (classId: number) => void
  onReplacementFileChange: (file: File | null) => void
  onConfirmDeleteReuploadChange: (value: boolean) => void
  onSaveDetails: (payload: {
    title: string
    description: string | null
    categoryId: number
    classId: number
    termId: number
    subjectId: number
    isPublished: boolean
  }) => Promise<void>
  onReplaceInPlace: () => Promise<void>
  onDeleteAndReupload: () => Promise<void>
  onClose: () => void
}

export function ResourceEditDialog({
  resource,
  initialTab,
  busy,
  savingDetails,
  replacingFile,
  classes,
  terms,
  categories,
  subjects,
  loadingSubjects,
  replacementFile,
  confirmDeleteReupload,
  formatFileSize,
  onClassChange,
  onReplacementFileChange,
  onConfirmDeleteReuploadChange,
  onSaveDetails,
  onReplaceInPlace,
  onDeleteAndReupload,
  onClose,
}: ResourceEditDialogProps) {
  const [tab, setTab] = useState<'details' | 'file'>(initialTab)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [categoryId, setCategoryId] = useState(0)
  const [classId, setClassId] = useState(0)
  const [termId, setTermId] = useState(0)
  const [subjectId, setSubjectId] = useState(0)
  const [isPublished, setIsPublished] = useState(false)

  useEffect(() => {
    if (!resource) return
    setTab(initialTab)
    setTitle(resource.title)
    setDescription(resource.description ?? '')
    setCategoryId(resource.category_id)
    setClassId(resource.class_id)
    setTermId(resource.term_id)
    setSubjectId(resource.subject_id)
    setIsPublished(resource.is_published)
  }, [resource, initialTab])

  useEffect(() => {
    if (loadingSubjects) return
    if (subjects.length === 0) {
      setSubjectId(0)
      return
    }
    if (!subjects.some((s) => s.id === subjectId)) {
      setSubjectId(subjects[0].id)
    }
  }, [subjects, subjectId, loadingSubjects])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    await onSaveDetails({
      title,
      description: description.trim() || null,
      categoryId,
      classId,
      termId,
      subjectId,
      isPublished,
    })
  }

  return (
    <Dialog
      open={resource !== null}
      onOpenChange={(open) => {
        if (!open && !busy) onClose()
      }}
    >
      <DialogContent className="max-w-xl">
        <DialogHeader className="border-b border-border pb-3">
          <DialogTitle>Edit Resource</DialogTitle>
          <div className="mt-3 flex gap-2">
            <Button
              type="button"
              size="sm"
              variant={tab === 'details' ? 'primary' : 'outline'}
              onClick={() => setTab('details')}
            >
              Details
            </Button>
            <Button
              type="button"
              size="sm"
              variant={tab === 'file' ? 'primary' : 'outline'}
              onClick={() => setTab('file')}
            >
              File &amp; Re-upload
            </Button>
          </div>
        </DialogHeader>

        {tab === 'details' ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="edit-title">Title</Label>
              <Input
                id="edit-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="edit-category">Category</Label>
                <Select
                  id="edit-category"
                  value={categoryId}
                  onChange={(e) => setCategoryId(Number(e.target.value))}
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
                  value={termId}
                  onChange={(e) => setTermId(Number(e.target.value))}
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
                  value={classId}
                  onChange={(e) => {
                    const nextClassId = Number(e.target.value)
                    setClassId(nextClassId)
                    onClassChange(nextClassId)
                  }}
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
                  disabled={loadingSubjects || !classId || subjects.length === 0}
                  value={subjectId}
                  onChange={(e) => setSubjectId(Number(e.target.value))}
                >
                  {subjects.length === 0 ? (
                    <option value="">
                      {loadingSubjects ? 'Loading...' : 'No subjects for class'}
                    </option>
                  ) : (
                    subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))
                  )}
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-description">Description</Label>
              <Input
                id="edit-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <label className="flex items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="h-4 w-4 rounded-sm border-input"
                style={{ accentColor: 'var(--brand-accent)' }}
              />
              Published (visible in public catalogue)
            </label>

            <DialogFooter>
              <Button type="button" variant="outline" disabled={savingDetails} onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={savingDetails}>
                {savingDetails ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save Details'}
              </Button>
            </DialogFooter>
          </form>
        ) : (
          <div className="space-y-4">
            <Card className="bg-muted/40">
              <CardContent className="space-y-1 py-3 text-xs">
                <p className="font-semibold text-foreground">Current File</p>
                <p className="text-muted-foreground">
                  {resource?.file_name} · {formatFileSize(resource?.file_size_bytes ?? 0)}
                </p>
              </CardContent>
            </Card>

            <div className="space-y-1.5">
              <Label htmlFor="replace-file-input">Choose replacement file</Label>
              <Input
                id="replace-file-input"
                type="file"
                onChange={(e) => {
                  onReplacementFileChange(e.target.files?.[0] ?? null)
                  onConfirmDeleteReuploadChange(false)
                }}
              />
            </div>

            <div className="space-y-2 rounded-md border border-border p-3 text-xs text-muted-foreground">
              <p className="font-semibold text-foreground">Option 1: Replace in place</p>
              <p>Updates the R2 object while keeping the same resource ID and order history.</p>
              <Button
                type="button"
                size="sm"
                variant="primary"
                disabled={replacingFile || !replacementFile}
                onClick={onReplaceInPlace}
              >
                {replacingFile ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                Replace File
              </Button>
            </div>

            <div className="space-y-2 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-xs">
              <p className="font-semibold text-destructive">Option 2: Delete &amp; Re-upload as new</p>
              <p className="text-muted-foreground">
                Permanently deletes this resource record first, then uploads the selected file with its existing metadata.
              </p>
              {!confirmDeleteReupload ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={replacingFile || !replacementFile}
                  onClick={() => onConfirmDeleteReuploadChange(true)}
                >
                  <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  Prepare Delete &amp; Re-upload
                </Button>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={replacingFile}
                    onClick={onDeleteAndReupload}
                  >
                    {replacingFile ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      'Confirm Delete & Re-upload'
                    )}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={replacingFile}
                    onClick={() => onConfirmDeleteReuploadChange(false)}
                  >
                    Cancel
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}