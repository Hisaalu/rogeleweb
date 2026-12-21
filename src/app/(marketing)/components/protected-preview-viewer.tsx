'use client'

import { useEffect, useState } from 'react'
import { Loader2, Lock, ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { apiUrl, getResourcePreviewUrl, type AcademicResource } from '@/lib/resources.client'

interface ProtectedPreviewViewerProps {
  resource: AcademicResource
  isPaid: boolean
  currency: string
  onSelectForCheckout: (resource: AcademicResource) => void
}

interface CachedPreview {
  pages: string[]
  docHtml: string | null
}

const MAX_PREVIEW_CACHE_ENTRIES = 24
const previewCache = new Map<number, CachedPreview>()
let pdfWorkerUrlPromise: Promise<string> | null = null

function getPdfWorkerSrc(): Promise<string> {
  if (typeof window === 'undefined') return Promise.resolve('/pdf.worker.min.mjs')
  if (!pdfWorkerUrlPromise) {
    pdfWorkerUrlPromise = fetch('/pdf.worker.min.mjs', {
      method: 'GET',
      cache: 'force-cache',
      redirect: 'manual',
    })
      .then((res) => {
        if (res.type === 'opaqueredirect' || res.status >= 300 || !res.ok) {
          return ''
        }
        const ct = res.headers.get('content-type')?.toLowerCase() ?? ''
        if (ct.includes('text/html')) return ''
        return '/pdf.worker.min.mjs'
      })
      .catch(() => '')
  }
  return pdfWorkerUrlPromise
}

function setCachedPreview(id: number, value: CachedPreview) {
  if (previewCache.has(id)) {
    previewCache.delete(id)
  } else if (previewCache.size >= MAX_PREVIEW_CACHE_ENTRIES) {
    const oldestKey = previewCache.keys().next().value
    if (oldestKey !== undefined) previewCache.delete(oldestKey)
  }
  previewCache.set(id, value)
}

function isPdfResource(resource: AcademicResource): boolean {
  return (
    resource.file_mime?.toLowerCase().includes('pdf') ||
    resource.file_name.toLowerCase().endsWith('.pdf')
  )
}

function isDocxResource(resource: AcademicResource): boolean {
  const mime = resource.file_mime?.toLowerCase() ?? ''
  const name = resource.file_name.toLowerCase()
  return mime.includes('wordprocessingml.document') || name.endsWith('.docx')
}

function isWordResource(resource: AcademicResource): boolean {
  const mime = resource.file_mime?.toLowerCase() ?? ''
  const name = resource.file_name.toLowerCase()
  return (
    isDocxResource(resource) ||
    mime.includes('msword') ||
    mime.includes('application/vnd.ms-word') ||
    name.endsWith('.doc')
  )
}

function isImageResource(resource: AcademicResource): boolean {
  return (
    resource.file_mime?.toLowerCase().startsWith('image/') ||
    /\.(png|jpe?g|webp|gif)$/i.test(resource.file_name)
  )
}

function sanitizePreviewHtml(rawHtml: string): string {
  if (typeof DOMParser === 'undefined') return ''
  const doc = new DOMParser().parseFromString(rawHtml, 'text/html')
  doc.querySelectorAll('script, iframe, object, embed, link, meta, style').forEach((el) => el.remove())
  doc.querySelectorAll('*').forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      const attrName = attr.name.toLowerCase()
      const attrVal = attr.value.trim().toLowerCase()
      if (attrName.startsWith('on') || (attrName === 'href' && attrVal.startsWith('javascript:'))) {
        el.removeAttribute(attr.name)
      }
    }
  })
  return doc.body.innerHTML
}

export function ProtectedPreviewViewer({
  resource,
  isPaid,
  currency,
  onSelectForCheckout,
}: ProtectedPreviewViewerProps) {
  const cached = !isPaid ? previewCache.get(resource.id) : undefined

  const [pages, setPages] = useState<string[]>(cached?.pages ?? [])
  const [docHtml, setDocHtml] = useState<string | null>(cached?.docHtml ?? null)
  const [loadingPages, setLoadingPages] = useState(false)
  const [fallbackImageMode, setFallbackImageMode] = useState(false)
  const [fallbackImageFailed, setFallbackImageFailed] = useState(false)

  useEffect(() => {
    setFallbackImageFailed(false)

    if (isPaid) {
      setPages([])
      setDocHtml(null)
      setFallbackImageMode(false)
      setLoadingPages(false)
      return
    }

    const hit = previewCache.get(resource.id)
    if (hit) {
      setPages(hit.pages)
      setDocHtml(hit.docHtml)
      setFallbackImageMode(false)
      setLoadingPages(false)
      return
    }

    let cancelled = false

    async function renderClientPreview() {
      setLoadingPages(true)
      setFallbackImageMode(false)
      setPages([])
      setDocHtml(null)

      const previewBase = getResourcePreviewUrl(resource.id)
      const previewUrl = `${previewBase}${previewBase.includes('?') ? '&' : '?'}preview=1`

      const activateFallback = () => {
        if (!cancelled) setFallbackImageMode(true)
      }

      try {
        if (isImageResource(resource)) {
          activateFallback()
          return
        }

        if (isWordResource(resource)) {
          if (!isDocxResource(resource)) {
            activateFallback()
            return
          }

          const res = await fetch(previewUrl, { credentials: 'include' })
          if (!res.ok) throw new Error(`Preview fetch failed (${res.status})`)

          const [mammoth, arrayBuffer] = await Promise.all([
            import('mammoth'),
            res.arrayBuffer(),
          ])
          if (cancelled) return

          const result = await mammoth.convertToHtml({ arrayBuffer })
          const cleanHtml = sanitizePreviewHtml(result.value)

          if (cancelled) return
          if (cleanHtml.trim().length > 0) {
            setDocHtml(cleanHtml)
            setCachedPreview(resource.id, { pages: [], docHtml: cleanHtml })
          } else {
            activateFallback()
          }
          return
        }

        if (!isPdfResource(resource)) {
          activateFallback()
          return
        }

        const res = await fetch(previewUrl, { credentials: 'include' })
        if (!res.ok) throw new Error(`Preview fetch failed (${res.status})`)

        const rawBuffer = await res.arrayBuffer()
        const data = new Uint8Array(rawBuffer)
        const header = new TextDecoder().decode(data.subarray(0, 5))
        if (header !== '%PDF-') {
          throw new Error(`Expected PDF bytes, got "${header}"`)
        }

        const [pdfjs, workerSrc] = await Promise.all([
          import('pdfjs-dist'),
          getPdfWorkerSrc(),
        ])
        if (cancelled) return

        if (workerSrc && pdfjs.GlobalWorkerOptions) {
          pdfjs.GlobalWorkerOptions.workerSrc = workerSrc
        }

        const doc = await pdfjs.getDocument({ data }).promise
        const pageLimit = Math.min(doc.numPages, 2)
        const rendered: string[] = []
        const accentColor =
          typeof document !== 'undefined'
            ? getComputedStyle(document.documentElement)
                .getPropertyValue('--brand-accent')
                .trim() || '#F06724'
            : '#F06724'

        for (let pageNum = 1; pageNum <= pageLimit; pageNum += 1) {
          if (cancelled) return
          const page = await doc.getPage(pageNum)
          const viewport = page.getViewport({ scale: 1.25 })
          const canvas = document.createElement('canvas')
          const ctx = canvas.getContext('2d')
          if (!ctx) continue

          canvas.width = Math.floor(viewport.width)
          canvas.height = Math.floor(viewport.height)
          await page.render({ canvas, canvasContext: ctx, viewport }).promise

          ctx.save()
          ctx.translate(canvas.width / 2, canvas.height / 2)
          ctx.rotate(-Math.PI / 6)
          ctx.font = 'bold 36px sans-serif'
          ctx.globalAlpha = 0.22
          ctx.fillStyle = accentColor
          ctx.textAlign = 'center'
          ctx.fillText('PAY TO DOWNLOAD AND EDIT', 0, 0)
          ctx.restore()

          rendered.push(canvas.toDataURL('image/jpeg', 0.82))
        }

        if (cancelled) return
        if (rendered.length > 0) {
          setPages(rendered)
          setCachedPreview(resource.id, { pages: rendered, docHtml: null })
        } else {
          activateFallback()
        }
      } catch (err) {
        if (process.env.NODE_ENV !== 'production') {
          console.warn('[ProtectedPreviewViewer] fallback:', err)
        }
        activateFallback()
      } finally {
        if (!cancelled) setLoadingPages(false)
      }
    }

    renderClientPreview()
    return () => {
      cancelled = true
    }
  }, [isPaid, resource])

  if (isPaid) {
    return (
      <iframe
        src={getResourcePreviewUrl(resource.id)}
        title={resource.title}
        className="h-full w-full flex-1 bg-background"
      />
    )
  }

  const showFallbackImage =
    !fallbackImageFailed && (fallbackImageMode || isImageResource(resource))

  return (
    <div
      className="relative flex-1 overflow-y-auto bg-muted/30 p-4 select-none sm:p-6"
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
      onCopy={(e) => e.preventDefault()}
    >
      <div className="mx-auto mb-4 flex max-w-3xl flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3 text-xs">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Lock className="h-4 w-4 shrink-0 text-brand-accent" />
          <span>
            Pay {currency} {resource.price_ugx.toLocaleString()} to download and edit!
          </span>
        </div>
        <Button
          type="button"
          size="sm"
          variant="primary"
          onClick={() => onSelectForCheckout(resource)}
        >
          Download
        </Button>
      </div>

      {loadingPages ? (
        <div className="flex h-64 items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Preparing protected preview...
        </div>
      ) : docHtml ? (
        <div className="relative mx-auto max-w-3xl overflow-hidden rounded-lg border border-border bg-background p-6 shadow-sm sm:p-8">
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="-rotate-24 rounded bg-background/60 px-3 py-1 text-sm font-bold tracking-widest text-foreground/25 uppercase">
              Preview Only
            </span>
          </div>
          <div
            className="relative z-10 max-w-none space-y-3 text-sm leading-relaxed text-foreground [&_h1]:text-xl [&_h1]:font-bold [&_h2]:text-lg [&_h2]:font-semibold [&_p]:my-2 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-border [&_td]:p-2 [&_th]:border [&_th]:border-border [&_th]:p-2"
            dangerouslySetInnerHTML={{ __html: docHtml }}
          />
        </div>
      ) : pages.length > 0 ? (
        <div className="mx-auto max-w-3xl space-y-4">
          {pages.map((src, idx) => (
            <div
              key={`${resource.id}-page-${idx + 1}`}
              className="relative overflow-hidden rounded-lg border border-border bg-background shadow-sm"
            >
              <img
                src={src}
                alt={`${resource.title} preview page ${idx + 1}`}
                draggable={false}
                className="block h-auto w-full select-none"
              />
            </div>
          ))}
        </div>
      ) : showFallbackImage ? (
        <div className="mx-auto max-w-3xl">
          <div className="relative overflow-hidden rounded-lg border border-border bg-background shadow-sm">
            <img
              src={apiUrl(`/api/v1/resources/${resource.id}/preview-page?page=1`)}
              alt={`${resource.title} preview`}
              draggable={false}
              onError={() => setFallbackImageFailed(true)}
              className="block h-auto w-full select-none"
            />
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <span className="-rotate-24 rounded bg-background/70 px-3 py-1 text-xs font-bold tracking-widest text-foreground/60 uppercase">
                Preview Only
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="mx-auto flex max-w-md flex-col items-center justify-center rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center">
          <ShieldAlert className="mb-3 h-8 w-8 text-muted-foreground" />
          <p className="text-sm font-semibold text-foreground">Preview unavailable for this file</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Purchase this resource to download and open the full document.
          </p>
        </div>
      )}
    </div>
  )
}