'use client'

import {
  ArrowLeft,
  ChevronRight,
  Folder,
  FolderOpen,
  GraduationCap,
  Layers,
  Upload,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { Select } from '@/components/ui/select'
import type { AcademicResource } from '@/lib/resources.client'

export interface FolderPath {
  classId: number | null
  termId: number | null
  categoryId: number | null
}

export interface FolderBucket {
  id: number
  name: string
  items: AcademicResource[]
}

interface Props {
  path: FolderPath
  onChangePath: (next: FolderPath) => void
  classFolders: FolderBucket[]
  termFolders: FolderBucket[]
  categoryFolders: FolderBucket[]
  filesInCategory: AcademicResource[]
  subjectOptions: { id: number; name: string }[]
  subjectFilter: string
  onSubjectFilterChange: (value: string) => void
  onOpenUpload: () => void
  summarizeItems: (items: AcademicResource[]) => {
    count: number
    published: number
    drafts: number
    bytes: number
  }
  renderRow: (item: AcademicResource) => React.ReactNode
}

function formatFileCount(count: number): string {
  return `${count} ${count === 1 ? 'file' : 'files'}`
}

export function ResourceFolderExplorer({
  path,
  onChangePath,
  classFolders,
  termFolders,
  categoryFolders,
  filesInCategory,
  subjectOptions,
  subjectFilter,
  onSubjectFilterChange,
  onOpenUpload,
  summarizeItems,
  renderRow,
}: Props) {
  const activeClass = classFolders.find((c) => c.id === path.classId)?.name ?? 'Class'
  const activeTerm = termFolders.find((t) => t.id === path.termId)?.name ?? 'Term'
  const activeCategory = categoryFolders.find((c) => c.id === path.categoryId)?.name ?? 'Folder'

  const goBack = () => {
    onSubjectFilterChange('')
    if (path.categoryId !== null) onChangePath({ ...path, categoryId: null })
    else if (path.termId !== null) onChangePath({ ...path, termId: null })
    else if (path.classId !== null) onChangePath({ classId: null, termId: null, categoryId: null })
  }

  const renderFolders = (
    buckets: FolderBucket[],
    tone: 'primary' | 'accent' | 'muted',
    onSelect: (id: number) => void,
  ) => (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
      {buckets.map((bucket) => {
        const s = summarizeItems(bucket.items)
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
                      {formatFileCount(s.count)}
                    </p>
                  </div>
                </div>
                <ChevronRight className="hidden h-4 w-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-foreground sm:block" />
              </div>

              <div className="mt-3.5 flex items-center gap-2 border-t border-border/60 pt-2.5 text-[11px] text-muted-foreground sm:mt-4 sm:text-xs">
                <span className="font-medium text-emerald-700 dark:text-emerald-300">
                  {s.published} published
                </span>
                <span>·</span>
                <span>{s.drafts} {s.drafts === 1 ? 'draft' : 'drafts'}</span>
              </div>
            </Card>
          </button>
        )
      })}
    </div>
  )

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <nav
          aria-label="Folder breadcrumbs"
          className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden text-sm"
        >
          <button
            type="button"
            onClick={() => {
              onSubjectFilterChange('')
              onChangePath({ classId: null, termId: null, categoryId: null })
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
                  onSubjectFilterChange('')
                  onChangePath({ ...path, termId: null, categoryId: null })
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
                  onSubjectFilterChange('')
                  onChangePath({ ...path, categoryId: null })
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
            title="No classes yet"
            description="Upload resources to classes."
            action={
              <Button type="button" variant="primary" onClick={onOpenUpload}>
                <Upload className="h-4 w-4" />
                Upload Resources
              </Button>
            }
          />
        ) : (
          renderFolders(classFolders, 'primary', (classId) =>
            onChangePath({ classId, termId: null, categoryId: null }),
          )
        ))}

      {path.classId !== null &&
        path.termId === null &&
        renderFolders(termFolders, 'accent', (termId) =>
          onChangePath({ ...path, termId, categoryId: null }),
        )}

      {path.classId !== null &&
        path.termId !== null &&
        path.categoryId === null &&
        renderFolders(categoryFolders, 'muted', (categoryId) => {
          onSubjectFilterChange('')
          onChangePath({ ...path, categoryId })
        })}

      {path.classId !== null && path.termId !== null && path.categoryId !== null && (
        <div className="space-y-3">
          {subjectOptions.length > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-muted-foreground">
                {formatFileCount(filesInCategory.length)} in {activeCategory}
              </p>
              <Select
                value={subjectFilter}
                onChange={(e) => onSubjectFilterChange(e.target.value)}
                className="w-full sm:w-52"
              >
                <option value="">All Subjects</option>
                {subjectOptions.map((s) => (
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
              description="Upload a document into this folder or pick another subject."
              action={
                <Button type="button" variant="primary" onClick={onOpenUpload}>
                  <Upload className="h-4 w-4" />
                  Upload Resource
                </Button>
              }
            />
          ) : (
            <Card className="overflow-hidden">
              <div className="divide-y divide-border">{filesInCategory.map(renderRow)}</div>
            </Card>
          )}
        </div>
      )}
    </div>
  )
}