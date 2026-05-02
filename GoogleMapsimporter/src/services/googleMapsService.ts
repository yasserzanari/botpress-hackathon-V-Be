import type { PlaceDetails, TextSearchCandidate } from '../types/googleMaps.js'

export class GoogleMapsApiError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'GoogleMapsApiError'
  }
}

function requireMapsKey(): string {
  const GOOGLE_MAPS_API_KEY = process.env.GOOGLE_MAPS_API_KEY
  if (!GOOGLE_MAPS_API_KEY) {
    throw new Error('Missing GOOGLE_MAPS_API_KEY environment variable')
  }
  return GOOGLE_MAPS_API_KEY
}

export function assertGoogleMapsApiKeyPresent(): void {
  requireMapsKey()
}

function mapsKey(): string {
  return requireMapsKey()
}

const DETAILS_FIELDS = [
  'place_id',
  'name',
  'formatted_address',
  'address_components',
  'geometry',
  'international_phone_number',
  'formatted_phone_number',
  'website',
  'url',
  'business_status',
  'types',
  'opening_hours',
  'current_opening_hours',
  'rating',
  'user_ratings_total',
  'reviews',
  'photos',
  'price_level',
  'editorial_summary',
].join(',')

export async function textSearchPlaces(query: string): Promise<TextSearchCandidate[]> {
  const key = mapsKey()
  const url = new URL('https://maps.googleapis.com/maps/api/place/textsearch/json')
  url.searchParams.set('query', query)
  url.searchParams.set('key', key)

  let res: Response
  try {
    res = await fetch(url)
  } catch {
    throw new GoogleMapsApiError('Google Maps API request failed.')
  }

  if (!res.ok) throw new GoogleMapsApiError('Google Maps API request failed.')

  const data = (await res.json()) as {
    status: string
    error_message?: string
    results?: TextSearchCandidate[]
  }

  if (data.status === 'ZERO_RESULTS') return []
  if (data.status !== 'OK') {
    throw new GoogleMapsApiError(
      data.error_message || `Places Text Search failed (status=${data.status}).`,
    )
  }
  return Array.isArray(data.results) ? data.results : []
}

export async function fetchPlaceDetails(placeId: string): Promise<PlaceDetails | null> {
  const key = mapsKey()
  const url = new URL('https://maps.googleapis.com/maps/api/place/details/json')
  url.searchParams.set('place_id', placeId)
  url.searchParams.set('fields', DETAILS_FIELDS)
  url.searchParams.set('key', key)

  let res: Response
  try {
    res = await fetch(url)
  } catch {
    throw new GoogleMapsApiError('Google Maps API request failed.')
  }

  if (!res.ok) throw new GoogleMapsApiError('Google Maps API request failed.')

  const data = (await res.json()) as {
    status: string
    error_message?: string
    result?: PlaceDetails
  }

  if (data.status === 'NOT_FOUND' || data.status === 'INVALID_REQUEST') return null
  if (data.status !== 'OK') {
    throw new GoogleMapsApiError(data.error_message || 'Google Maps API request failed.')
  }
  return data.result ?? null
}

export async function fetchPlacePhotoBytes(
  photoReference: string,
  maxWidth: number,
): Promise<{ contentType: string; buffer: Buffer }> {
  const key = mapsKey()
  const url = new URL('https://maps.googleapis.com/maps/api/place/photo')
  url.searchParams.set('maxwidth', String(maxWidth))
  url.searchParams.set('photo_reference', photoReference)
  url.searchParams.set('key', key)

  let res: Response
  try {
    res = await fetch(url, { redirect: 'follow' })
  } catch {
    throw new GoogleMapsApiError('Google Maps API request failed.')
  }

  if (!res.ok) throw new GoogleMapsApiError('Google Maps API request failed.')

  const contentType = res.headers.get('content-type') || 'image/jpeg'
  const arrayBuf = await res.arrayBuffer()
  return { contentType, buffer: Buffer.from(arrayBuf) }
}
