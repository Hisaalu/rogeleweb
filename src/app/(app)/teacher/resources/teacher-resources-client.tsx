'use client'

import { useCallback, useEffect, useState } from 'react'
import { Eye, FolderOpen, Globe, Lock, Receipt, Trash2, Upload } from 'lucide-react'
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
import { PageSkeleton } from '@/components/ui/page-skeleton'
import { useToast } from '@/components/ui/toast-provider'
import { ResourceBulkUpload } from './resource-bulk-upload'
import {
  apiUrl,
  getResourcePreviewUrl,
  runSequentialDownloads,
  type AcademicResource,
  type OrderStatus,
} from '@/lib/resources.client'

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
  const [previewId, setPreviewId] = useState<number | null>(null)
  const [deleteTargetId, setDeleteTargetId] = useState<number | null>(null)
  const [deleting, setDeleting] = useState(false)

  const loadData = useCallback(async (authToken: string) => {
    if (!authToken) {
      setResources([])
      setPurchases([])
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const headers = { Authorization: `Bearer ${authToken}` }
      const [resList, ordList] = await Promise.all([
        fetch(apiUrl('/api/v1/teacher/resources'), { headers, cache: 'no-store' }),
        fetch(apiUrl('/api/v1/teacher/resources/purchases'), { headers, cache: 'no-store' }),
      ])
      if (resList.ok) {
        const json = await resList.json()
        setResources(Array.isArray(json?.data) ? json.data : [])
      }
      if (ordList.ok) {
        const json = await ordList.json()
        setPurchases(Array.isArray(json) ? json : [])
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData(token)
  }, [loadData, token])

  async function handleTogglePublish(item: AcademicResource) {
    if (!token) {
      showToast('Authentication session missing. Please sign in again.', 'error')
      return
    }
    const res = await fetch(apiUrl(`/api/v1/teacher/resources/${item.id}/publish`), {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ published: !item.is_published }),
    })
    if (res.ok) {
      const updated: AcademicResource = await res.json()
      setResources((prev) => prev.map((r) => (r.id === item.id ? updated : r)))
      showToast(
        updated.is_published ? 'Resource published' : 'Resource moved to draft',
        'success',
      )
    } else {
      showToast('Could not update publish status', 'error')
    }
  }

  async function handleConfirmDelete() {
    if (!token || deleteTargetId === null) {
      showToast('Authentication session missing. Please sign in again.', 'error')
      return
    }
    setDeleting(true)
    try {
      const res = await fetch(apiUrl(`/api/v1/teacher/resources/${deleteTargetId}`), {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        setResources((prev) => prev.filter((r) => r.id !== deleteTargetId))
        setDeleteTargetId(null)
        showToast('Resource deleted', 'success')
      } else {
        showToast('Could not delete resource', 'error')
      }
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
                      <p className="truncate font-semibold text-foreground">{item.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.category_name} · {item.class_name} · {item.term_name} · {item.subject_name}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {item.has_preview && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setPreviewId(item.id)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleTogglePublish(item)}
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

        <Dialog open={previewId !== null} onOpenChange={(open) => !open && setPreviewId(null)}>
          <DialogContent className="flex h-[82vh] max-w-4xl flex-col p-0">
            <DialogHeader className="border-b border-border px-5 py-3.5">
              <DialogTitle className="text-sm">Preview</DialogTitle>
            </DialogHeader>
            {previewId !== null && (
              <iframe
                src={getResourcePreviewUrl(previewId)}
                title="Preview"
                className="h-full w-full flex-1 bg-background"
              />
            )}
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