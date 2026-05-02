import type { ImportCtx } from '../importCtx.js'
import { parseUserBusinessInput } from '../tools/parseUserBusinessInput.js'
import { searchGooglePlace } from '../tools/searchGooglePlace.js'
import { fetchGooglePlaceDetails } from '../tools/fetchGooglePlaceDetails.js'
import { fetchGooglePlacePhotos } from '../tools/fetchGooglePlacePhotos.js'
import { analyzeReviews } from '../tools/analyzeReviews.js'
import { inferCampaignFields } from '../tools/inferCampaignFields.js'
import { validateCampaignJson } from '../tools/validateCampaignJson.js'
import { returnCampaignPayload } from '../tools/returnCampaignPayload.js'

/**
 * Séquence fonctionnelle du workflow `importGoogleMapsBusiness`
 * (parse → search → details → photos → reviews → infer → validate → return).
 */
export async function runImportGoogleMapsBusinessSequential(
  ctx: ImportCtx,
): Promise<{ body: Record<string, unknown> } | null> {
  parseUserBusinessInput(ctx)

  const searchAbort = await searchGooglePlace(ctx)
  if (searchAbort) return { body: searchAbort.body }

  const detailsErr = await fetchGooglePlaceDetails(ctx)
  if (detailsErr) return { body: detailsErr }

  fetchGooglePlacePhotos(ctx)
  analyzeReviews(ctx)
  inferCampaignFields(ctx)
  validateCampaignJson(ctx)
  returnCampaignPayload(ctx)

  return null
}
