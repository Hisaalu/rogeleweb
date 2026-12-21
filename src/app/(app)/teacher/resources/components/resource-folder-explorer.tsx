'use client'

import { memo, useCallback, useMemo, type ReactNode } from 'react'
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

export interface FolderSummary {
  count: number
  published: number
  drafts: number
  bytes: number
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
  summarizeItems: (items: AcademicResource[]) => FolderSummary
  renderRow: (item: AcademicResource) => ReactNode
}

function formatFileCount(count: number): string {
  return `${count} ${count === 1 ? 'file' : 'files'}`
}

interface FolderGridProps {
  buckets: FolderBucket[]
  tone: 'primary' | 'accent' | 'muted'
  onSelect: (id: number) => void
  summarizeItems: (items: AcademicResource[]) => FolderSummary
}

const FolderGrid = memo(function FolderGrid({
  buckets,
  tone,
  onSelect,
  summarizeItems,
}: FolderGridProps) {
  const Icon = tone === 'primary' ? GraduationCap : tone === 'accent' ? Folder : Layers

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
      {buckets.map((bucket) => {
        const s = summarizeItems(bucket.items)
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
                <span>
                  {s.drafts} {s.drafts === 1 ? 'draft' : 'drafts'}
                </span>
              </div>
            </Card>
          </button>
        )
      })}
    </div>
  )
})

export const ResourceFolderExplorer = memo(function ResourceFolderExplorer({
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
  const activeClass = useMemo(
    () => classFolders.find((c) => c.id === path.classId)?.name ?? 'Class',
    [classFolders, path.classId],
  )
  const activeTerm = useMemo(
    () => termFolders.find((t) => t.id === path.termId)?.name ?? 'Term',
    [termFolders, path.termId],
  )
  const activeCategory = useMemo(
    () => categoryFolders.find((c) => c.id === path.categoryId)?.name ?? 'Folder',
    [categoryFolders, path.termId, path.categoryId],
  )

  const jumpToRoot = useCallback(() => {
    onSubjectFilterChange('')
    onChangePath({ classId: null, termId: null, categoryId: null })
  }, [onChangePath, onSubjectFilterChange])

  const jumpToClass = useCallback(() => {
    onSubjectFilterChange('')
    onChangePath({ classId: path.classId, termId: null, categoryId: null })
  }, [onChangePath, onSubjectFilterChange, path.classId])

  const jumpToTerm = useCallback(() => {
    onSubjectFilterChange('')
    onChangePath({ classId: path.classId, termId: path.termId, categoryId: null })
  }, [onChangePath, onSubjectFilterChange, path.classId, path.termId])

  const goBack = useCallback(() => {
    onSubjectFilterChange('')
    if (path.categoryId !== null) {
      onChangePath({ ...path, categoryId: null })
    } else if (path.termId !== null) {
      onChangePath({ ...path, termId: null })
    } else if (path.classId !== null) {
      onChangePath({ classId: null, termId: null, categoryId: null })
    }
  }, [onChangePath, onSubjectFilterChange, path])

  const handleSelectClass = useCallback(
    (classId: number) => onChangePath({ classId, termId: null, categoryId: null }),
    [onChangePath],
  )

  const handleSelectTerm = useCallback(
    (termId: number) => onChangePath({ ...path, termId, categoryId: null }),
    [onChangePath, path],
  )

  const handleSelectCategory = useCallback(
    (categoryId: number) => {
      onSubjectFilterChange('')
      onChangePath({ ...path, categoryId })
    },
    [onChangePath, onSubjectFilterChange, path],
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <nav aria-label="Folder breadcrumbs" className="flex flex-wrap items-center gap-1 text-sm">
          <button
            type="button"
            onClick={jumpToRoot}
            className="rounded-md px-2 py-1 font-medium hover:bg-muted"
          >
            Classes
          </button>
          {path.classId !== null && (
            <>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
              <button
                type="button"
                onClick={jumpToClass}
                className="rounded-md px-2 py-1 font-medium hover:bg-muted"
              >
                {activeClass}
              </button>
            </>
          )}
          {path.termId !== null && (
            <>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
              <button
                type="button"
                onClick={jumpToTerm}
                className="rounded-md px-2 py-1 font-medium hover:bg-muted"
              >
                {activeTerm}
              </button>
            </>
          )}
          {path.categoryId !== null && (
            <>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
              <span className="rounded-md bg-muted px-2 py-1 font-semibold">{activeCategory}</span>
            </>
          )}
        </nav>

        {path.classId !== null && (
          <Button type="button" size="sm" variant="outline" onClick={goBack}>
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
          <FolderGrid
            buckets={classFolders}
            tone="primary"
            onSelect={handleSelectClass}
            summarizeItems={summarizeItems}
          />
        ))}

      {path.classId !== null && path.termId === null && (
        <FolderGrid
          buckets={termFolders}
          tone="accent"
          onSelect={handleSelectTerm}
          summarizeItems={summarizeItems}
        />
      )}

      {path.classId !== null && path.termId !== null && path.categoryId === null && (
        <FolderGrid
          buckets={categoryFolders}
          tone="muted"
          onSelect={handleSelectCategory}
          summarizeItems={summarizeItems}
        />
      )}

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
})