import type { ParsedBusinessIntent } from '../../types/importPipeline.js'
import type { ImportCtx } from '../importCtx.js'

export type { ParsedBusinessIntent }

export function extractPlaceIdFromGoogleMapsInput(raw: string): string | null {
  const s = raw.trim()

  const qp = s.match(/[?&#]query_place_id=([^&]+)/i)
  if (qp?.[1]) return decodeURIComponent(qp[1])

  const qp2 = s.match(/[?&#]place_id=([^&]+)/i)
  if (qp2?.[1]) return decodeURIComponent(qp2[1])

  const cid = s.match(/\b(ChIJ[A-Za-z0-9_-]{10,})\b/)
  if (cid?.[1]) return cid[1]

  const dataId = s.match(/!1s(ChIJ[A-Za-z0-9_-]{10,})/)
  if (dataId?.[1]) return dataId[1]

  if (/^[A-Za-z0-9_-]{15,}$/.test(s) && s.startsWith('ChIJ')) return s

  return null
}

export function parseUserBusinessInput(ctx: ImportCtx): void {
  const raw = ctx.input.input.trim()
  const placeId = extractPlaceIdFromGoogleMapsInput(raw)
  ctx.parsed = placeId ? { kind: 'place_id', placeId } : { kind: 'text_query', query: raw }
}
