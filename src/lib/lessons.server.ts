import 'server-only'
import { serverApiRequest } from './server-api'
import type { Lesson, LessonListMeta, LessonMaterial } from '@/types/lesson'
import type { Class, Subject } from '@/types/admin'

function parseList(res: unknown, requestedPage: number, requestedPerPage: number): { lessons: Lesson[]; meta: LessonListMeta } {
  let lessons: Lesson[] = []
  let rawMeta: any = {}

  if (Array.isArray(res)) {
    lessons = res as Lesson[]
  } else if (res && typeof res === 'object') {
    const r = res as { data?: Lesson[]; value?: Lesson[]; meta?: any }
    if (Array.isArray(r.data)) lessons = r.data
    else if (Array.isArray(r.value)) lessons = r.value
    rawMeta = r.meta || {}
  }

  let page = typeof rawMeta.page === 'number' ? rawMeta.page : requestedPage
  let per_page = typeof rawMeta.per_page === 'number' ? rawMeta.per_page : requestedPerPage
  let total = typeof rawMeta.total === 'number' ? rawMeta.total : 0
  let last_page = typeof rawMeta.last_page === 'number' ? rawMeta.last_page : 1

  if (!rawMeta.total && !rawMeta.last_page) {
    if (lessons.length === requestedPerPage) {
      last_page = page + 1
      total = last_page * per_page
    } else {
      last_page = page
      total = (page - 1) * per_page + lessons.length
    }
  }

  return {
    lessons,
    meta: { page, per_page, total, last_page }
  }
}

export async function listLessonsServer(params: {
  q?: string
  subject_id?: number
  class_id?: number
  page?: number
  per_page?: number
}): Promise<{ lessons: Lesson[]; meta: LessonListMeta }> {
  const page = params.page ?? 1
  const per_page = params.per_page ?? 10
  
  const sp = new URLSearchParams()
  sp.set('page', String(page))
  sp.set('per_page', String(per_page))
  if (params.q) sp.set('q', params.q)
  if (params.subject_id) sp.set('subject_id', String(params.subject_id))
  if (params.class_id) sp.set('class_id', String(params.class_id))

  try {
    const res = await serverApiRequest<unknown>(`/api/v1/lessons?${sp.toString()}`)
    return parseList(res, page, per_page)
  } catch {
    return {
      lessons: [],
      meta: { page, per_page, total: 0, last_page: page },
    }
  }
}

export async function listBookmarksServer(): Promise<Lesson[]> {
  try {
    const res = await serverApiRequest<unknown>('/api/v1/lessons/bookmarks')
    return parseList(res, 1, 100).lessons
  } catch {
    return []
  }
}

export interface BookmarksPage {
  lessons: Lesson[]
  meta: { page: number; per_page: number; total: number; last_page: number }
}

export async function listBookmarksPagedServer(params: {
  page?: number
  per_page?: number
} = {}): Promise<BookmarksPage> {
  const page = params.page ?? 1
  const per_page = params.per_page ?? 12
  const sp = new URLSearchParams()
  sp.set('page', String(page))
  sp.set('per_page', String(per_page))

  try {
    const res = await serverApiRequest<unknown>(
      `/api/v1/lessons/bookmarks?${sp.toString()}`,
    )
    const r = (res ?? {}) as {
      data?: Lesson[]
      meta?: {
        page?: number
        per_page?: number
        total?: number
        last_page?: number
      }
    }
    const lessons = Array.isArray(r.data) ? r.data : []
    return {
      lessons,
      meta: {
        page: r.meta?.page ?? page,
        per_page: r.meta?.per_page ?? per_page,
        total: r.meta?.total ?? lessons.length,
        last_page: r.meta?.last_page ?? 1,
      },
    }
  } catch {
    return {
      lessons: [],
      meta: { page, per_page, total: 0, last_page: 1 },
    }
  }
}

export async function getBookmarkCountServer(): Promise<number> {
  try {
    const res = await serverApiRequest<{ count?: number } | number>(
      '/api/v1/lessons/bookmarks/count',
    )
    if (typeof res === 'number') return res
    return res?.count ?? 0
  } catch {
    return 0
  }
}

export async function listMaterialsServer(
  lessonId: number,
): Promise<LessonMaterial[]> {
  try {
    const res = await serverApiRequest<unknown>(
      `/api/v1/lessons/${lessonId}/materials`,
    )
    if (Array.isArray(res)) return res as LessonMaterial[]
    const r = (res ?? {}) as {
      data?: LessonMaterial[]
      value?: LessonMaterial[]
    }
    if (Array.isArray(r.data)) return r.data
    if (Array.isArray(r.value)) return r.value
    return []
  } catch {
    return []
  }
}

export async function listSubjectsServer(classId?: number): Promise<Subject[]> {
  try {
    const sp = new URLSearchParams()
    sp.set('per_page', '100')
    if (classId) sp.set('class_id', String(classId))

    const res = await serverApiRequest<unknown>(`/api/v1/subjects?${sp.toString()}`)
    
    if (Array.isArray(res)) return res as Subject[]
    const r = (res ?? {}) as { data?: Subject[]; value?: Subject[] }
    if (Array.isArray(r.data)) return r.data
    if (Array.isArray(r.value)) return r.value
    return []
  } catch (err) {
    console.error(`Failed to fetch subjects for class ${classId}:`, err)
    return []
  }
}

export async function listClassesServer(): Promise<Class[]> {
  try {
    const res = await serverApiRequest<unknown>('/api/v1/classes?per_page=100')
    if (Array.isArray(res)) return res as Class[]
    const r = (res ?? {}) as { data?: Class[]; value?: Class[] }
    if (Array.isArray(r.data)) return r.data
    if (Array.isArray(r.value)) return r.value
    return []
  } catch {
    return []
  }
}

function extractPhotoUrl(obj: unknown): string | null {
  if (!obj || typeof obj !== 'object') return null
  const r = obj as Record<string, unknown>
  const nested =
    r.data && typeof r.data === 'object' ? (r.data as Record<string, unknown>) : r
  const teacherObj =
    nested.teacher && typeof nested.teacher === 'object'
      ? (nested.teacher as Record<string, unknown>)
      : null

  const candidate =
    nested.teacher_profile_photo ??
    nested.teacher_photo ??
    nested.profile_photo ??
    nested.avatar_url ??
    nested.avatar ??
    teacherObj?.profile_photo ??
    teacherObj?.avatar_url ??
    null

  return typeof candidate === 'string' && candidate.trim() ? candidate.trim() : null
}

function normalizeLesson(raw: unknown): Lesson | null {
  if (!raw || typeof raw !== 'object') return null
  const record = raw as Record<string, unknown>
  const nested =
    record.data && typeof record.data === 'object'
      ? (record.data as Record<string, unknown>)
      : record

  return {
    ...(nested as unknown as Lesson),
    teacher_profile_photo: extractPhotoUrl(raw),
  }
}

export async function getLessonServer(id: number): Promise<Lesson | null> {
  try {
    const res = await serverApiRequest<unknown>(`/api/v1/lessons/${id}`)
    const lesson = normalizeLesson(res)
    if (!lesson) return null

    if (!lesson.teacher_profile_photo && lesson.teacher_id) {
      for (const path of [
        `/api/v1/users/${lesson.teacher_id}`,
        `/api/v1/teachers/${lesson.teacher_id}`,
      ]) {
        try {
          const userRes = await serverApiRequest<unknown>(path)
          const photo = extractPhotoUrl(userRes)
          if (photo) {
            lesson.teacher_profile_photo = photo
            break
          }
        } catch {
        }
      }
    }

    return lesson
  } catch {
    return null
  }
}