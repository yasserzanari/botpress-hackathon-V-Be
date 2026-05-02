import type { TextSearchCandidate } from '../../types/googleMaps.js'
import { GoogleMapsApiError, textSearchPlaces } from '../../services/googleMapsService.js'
import type { ImportCtx } from '../importCtx.js'

function enrichQuery(ctx: ImportCtx): string {
  const fb = ctx.input.targetGeoFallback?.trim()
  if (!ctx.parsed || ctx.parsed.kind !== 'text_query') return ''
  const base = ctx.parsed.query.trim()
  return fb ? `${base} ${fb}` : base
}

function exactMatch(results: TextSearchCandidate[], query: string): TextSearchCandidate | undefined {
  const q = query.trim().toLowerCase()
  const matches = results.filter((r) => r.name.trim().toLowerCase() === q)
  if (matches.length === 1) return matches[0]
  return undefined
}

function pickBest(results: TextSearchCandidate[]): TextSearchCandidate {
  const operational = results.filter((r) => r.business_status !== 'CLOSED_PERMANENTLY')
  const pool = operational.length ? operational : [...results]
  pool.sort((a, b) => (b.user_ratings_total ?? 0) - (a.user_ratings_total ?? 0))
  return pool[0]!
}

function shouldDisambiguate(results: TextSearchCandidate[], query: string, hasFallback: boolean): boolean {
  if (results.length <= 1) return false
  if (exactMatch(results, query)) return false
  if (hasFallback) return false
  const tokens = query.trim().split(/\s+/).filter(Boolean)
  return tokens.length <= 3
}

export type SearchAbort =
  | { type: 'MULTIPLE_MATCHES'; body: Record<string, unknown> }
  | { type: 'BUSINESS_NOT_FOUND'; body: Record<string, unknown> }
  | { type: 'GOOGLE_MAPS_API_ERROR'; body: Record<string, unknown> }

export async function searchGooglePlace(ctx: ImportCtx): Promise<SearchAbort | null> {
  if (!ctx.parsed) throw new Error('parseUserBusinessInput doit précéder searchGooglePlace')

  if (ctx.parsed.kind === 'place_id') {
    ctx.placeId = ctx.parsed.placeId
    return null
  }

  const q = enrichQuery(ctx)
  let results: TextSearchCandidate[]
  try {
    results = await textSearchPlaces(q)
  } catch (e) {
    if (e instanceof GoogleMapsApiError) {
      return {
        type: 'GOOGLE_MAPS_API_ERROR',
        body: {
          error: 'GOOGLE_MAPS_API_ERROR',
          message: 'Google Maps API request failed.',
          detail: e.message,
        },
      }
    }
    return {
      type: 'BUSINESS_NOT_FOUND',
      body: {
        error: 'BUSINESS_NOT_FOUND',
        message:
          'No matching Google Maps business was found. Please provide a more specific business name, city, or Google Maps URL.',
      },
    }
  }

  results = results.filter((r) => r.business_status !== 'CLOSED_PERMANENTLY')
  if (results.length === 0) {
    return {
      type: 'BUSINESS_NOT_FOUND',
      body: {
        error: 'BUSINESS_NOT_FOUND',
        message:
          'No matching Google Maps business was found. Please provide a more specific business name, city, or Google Maps URL.',
      },
    }
  }

  const hit = exactMatch(results, ctx.parsed.query)
  if (hit) {
    ctx.placeId = hit.place_id
    return null
  }

  const hasFallback = Boolean(ctx.input.targetGeoFallback?.trim())
  if (shouldDisambiguate(results, ctx.parsed.query, hasFallback)) {
    return {
      type: 'MULTIPLE_MATCHES',
      body: {
        error: 'MULTIPLE_MATCHES',
        message: 'Multiple businesses were found. Please choose one.',
        matches: results.slice(0, 8).map((r) => ({
          name: r.name,
          address: r.formatted_address ?? '',
          placeId: r.place_id,
        })),
      },
    }
  }

  const best = pickBest(results)
  ctx.placeId = best.place_id
  return null
}
