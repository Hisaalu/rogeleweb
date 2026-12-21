'use client'

import { useState, type Dispatch, type SetStateAction } from 'react'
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

  function requireToken(): boolean {
    if (token) return true
    showToast('Authentication session missing. Please sign in again.', 'error')
    return false
  }

  async function saveDetails(payload: {
    title: string
    description: string | null
    categoryId: number
    classId: number
    termId: number
    subjectId: number
    isPublished: boolean
  }) {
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
      setResources((prev) => prev.map((r) => (r.id === updated.id ? updated : r)))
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
  }

  async function replaceInPlace() {
    if (!editingResource || !replacementFile || !requireToken()) return
    setReplacingFile(true)
    try {
      const updated = await replaceTeacherResourceFile(
        editingResource.id,
        replacementFile,
        token,
      )
      setResources((prev) => prev.map((r) => (r.id === updated.id ? updated : r)))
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
  }

  async function deleteAndReupload() {
    if (!editingResource || !replacementFile || !requireToken()) return
    setReplacingFile(true)
    try {
      await deleteTeacherResource(editingResource.id, token)
      const [created] = await bulkUploadResources(
        [
          {
            file: replacementFile,
            meta: {
              title: editingResource.title,
              description: editingResource.description ?? undefined,
              category_id: editingResource.category_id,
              class_id: editingResource.class_id,
              term_id: editingResource.term_id,
              subject_id: editingResource.subject_id,
              is_published: editingResource.is_published,
            },
          },
        ],
        token,
      )
      setResources((prev) => [
        ...(created ? [created] : []),
        ...prev.filter((r) => r.id !== editingResource.id),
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
  }

  async function togglePublish(item: AcademicResource) {
    if (!requireToken()) return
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

  async function confirmDelete() {
    if (deleteTargetId === null || !requireToken()) return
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