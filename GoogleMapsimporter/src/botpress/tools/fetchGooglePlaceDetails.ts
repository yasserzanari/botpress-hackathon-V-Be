import { fetchPlaceDetails } from '../../services/googleMapsService.js'
import { GoogleMapsApiError } from '../../services/googleMapsService.js'
import type { ImportCtx } from '../importCtx.js'

export async function fetchGooglePlaceDetails(ctx: ImportCtx): Promise<Record<string, unknown> | null> {
  if (!ctx.placeId) throw new Error('searchGooglePlace doit fournir placeId avant fetchGooglePlaceDetails')

  try {
    const details = await fetchPlaceDetails(ctx.placeId)
    if (!details) {
      return {
        error: 'BUSINESS_NOT_FOUND',
        message:
          'No matching Google Maps business was found. Please provide a more specific business name, city, or Google Maps URL.',
      }
    }
    ctx.details = details
    return null
  } catch (e) {
    if (e instanceof GoogleMapsApiError) {
      return {
        error: 'GOOGLE_MAPS_API_ERROR',
        message: 'Google Maps API request failed.',
        detail: e.message,
      }
    }
    throw e
  }
}
