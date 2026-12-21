import { NextRequest, NextResponse } from 'next/server'

export async function GET(
  request: NextRequest,
  context: { params: { id: string } },
) {
  const apiBase = process.env.NEXT_PUBLIC_API_URL ?? process.env.API_BASE_URL
  if (!apiBase) {
    return NextResponse.json({ error: 'API base URL not configured' }, { status: 500 })
  }

  const search = request.nextUrl.search || '?preview=1'
  const id = encodeURIComponent(context.params.id)
  const upstreamUrl = `${apiBase.replace(/\/$/, '')}/api/v1/resources/${id}/preview${search}`

  const cookieHeader = request.headers.get('cookie')
  const authHeader = request.headers.get('authorization')

  const upstream = await fetch(upstreamUrl, {
    headers: {
      ...(cookieHeader ? { cookie: cookieHeader } : {}),
      ...(authHeader ? { authorization: authHeader } : {}),
    },
    cache: 'no-store',
  })

  const headers = new Headers()
  for (const key of ['content-type', 'content-disposition', 'content-length']) {
    const val = upstream.headers.get(key)
    if (val) headers.set(key, val)
  }

  return new NextResponse(upstream.body, {
    status: upstream.status,
    headers,
  })
}