'use client'

import { useCallback, useState, type Dispatch, type SetStateAction } from 'react'
import {
  bulkUploadResources,
  deleteTeacherResource,
  replaceTeacherResourceFile,
  setTeacherResourcePublished,
  updateTeacherResource,
  type AcademicResource,
} from '@/lib/resources.client'

type Notify = (message: string, type: 'success' | 'error') => void

interface UseTeacherResourceActionsOptions {
  token: string
  showToast: Notify
  setResources: Dispatch<SetStateAction<AcademicResource[]>>
  editingResource: AcademicResource | null
  setEditingResource: Dispatch<SetStateAction<AcademicResource | null>>
  replacementFile: File | null
  setReplacementFile: Dispatch<SetStateAction<File | null>>
  setConfirmDeleteReupload: Dispatch<SetStateAction<boolean>>
  deleteTargetId: number | null
  setDeleteTargetId: Dispatch<SetStateAction<number | null>>
}

function replaceResourceById(
  prev: AcademicResource[],
  updated: AcademicResource,
): AcademicResource[] {
  let changed = false
  const next = prev.map((r) => {
    if (r.id !== updated.id) return r
    changed = true
    return updated
  })
  return changed ? next : prev
}

export function useTeacherResourceActions({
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
}: UseTeacherResourceActionsOptions) {
  const [savingEdit, setSavingEdit] = useState(false)
  const [replacingFile, setReplacingFile] = useState(false)
  const [togglingId, setTogglingId] = useState<number | null>(null)
  const [deleting, setDeleting] = useState(false)

  const requireToken = useCallback((): boolean => {
    if (token) return true
    showToast('Authentication session missing. Please sign in again.', 'error')
    return false
  }, [showToast, token])

  const saveDetails = useCallback(
    async (payload: {
      title: string
      description: string | null
      categoryId: number
      classId: number
      termId: number
      subjectId: number
      isPublished: boolean
    }) => {
      if (!editingResource || !requireToken()) return
      setSavingEdit(true)
      try {
        const updated = await updateTeacherResource(
          editingResource.id,
          {
            title: payload.title.trim(),
            description: payload.description,
            category_id: payload.categoryId,
            class_id: payload.classId,
            term_id: payload.termId,
            subject_id: payload.subjectId,
            is_published: payload.isPublished,
          },
          token,
        )
        setResources((prev) => replaceResourceById(prev, updated))
        setEditingResource(null)
        showToast('Resource details saved', 'success')
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Could not update resource',
          'error',
        )
      } finally {
        setSavingEdit(false)
      }
    },
    [editingResource, requireToken, setEditingResource, setResources, showToast, token],
  )

  const replaceInPlace = useCallback(async () => {
    if (!editingResource || !replacementFile || !requireToken()) return
    setReplacingFile(true)
    try {
      const updated = await replaceTeacherResourceFile(
        editingResource.id,
        replacementFile,
        token,
      )
      setResources((prev) => replaceResourceById(prev, updated))
      setEditingResource(updated)
      setReplacementFile(null)
      setConfirmDeleteReupload(false)
      showToast('File replaced in place', 'success')
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not replace file',
        'error',
      )
    } finally {
      setReplacingFile(false)
    }
  }, [
    editingResource,
    replacementFile,
    requireToken,
    setConfirmDeleteReupload,
    setEditingResource,
    setReplacementFile,
    setResources,
    showToast,
    token,
  ])

  const deleteAndReupload = useCallback(async () => {
    if (!editingResource || !replacementFile || !requireToken()) return
    const target = editingResource
    setReplacingFile(true)
    try {
      await deleteTeacherResource(target.id, token)
      const [created] = await bulkUploadResources(
        [
          {
            file: replacementFile,
            meta: {
              title: target.title,
              description: target.description ?? undefined,
              category_id: target.category_id,
              class_id: target.class_id,
              term_id: target.term_id,
              subject_id: target.subject_id,
              is_published: target.is_published,
            },
          },
        ],
        token,
      )
      setResources((prev) => [
        ...(created ? [created] : []),
        ...prev.filter((r) => r.id !== target.id),
      ])
      setEditingResource(null)
      setReplacementFile(null)
      setConfirmDeleteReupload(false)
      showToast('Deleted old resource and re-uploaded file', 'success')
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Delete and re-upload failed',
        'error',
      )
    } finally {
      setReplacingFile(false)
    }
  }, [
    editingResource,
    replacementFile,
    requireToken,
    setConfirmDeleteReupload,
    setEditingResource,
    setReplacementFile,
    setResources,
    showToast,
    token,
  ])

  const togglePublish = useCallback(
    async (item: AcademicResource) => {
      if (!requireToken()) return
      setTogglingId(item.id)
      try {
        const updated = await setTeacherResourcePublished(
          item.id,
          !item.is_published,
          token,
        )
        setResources((prev) => replaceResourceById(prev, updated))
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
    },
    [requireToken, setResources, showToast, token],
  )

  const confirmDelete = useCallback(async () => {
    if (deleteTargetId === null || !requireToken()) return
    const targetId = deleteTargetId
    setDeleting(true)
    try {
      await deleteTeacherResource(targetId, token)
      setResources((prev) => prev.filter((r) => r.id !== targetId))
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
  }, [deleteTargetId, requireToken, setDeleteTargetId, setResources, showToast, token])

  return {
    savingEdit,
    replacingFile,
    togglingId,
    deleting,
    saveDetails,
    replaceInPlace,
    deleteAndReupload,
    togglePublish,
    confirmDelete,
  }
}