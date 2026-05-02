import type { BusinessImportInput } from '../schemas/businessImportInputSchema.js'
import type { Campaign } from '../types/campaign.js'
import type { ParsedBusinessIntent } from '../types/importPipeline.js'
import type { PlaceDetails } from '../types/googleMaps.js'
import type { ReviewAnalysis } from '../types/googleMaps.js'

export type ImportCtx = {
  input: BusinessImportInput
  publicBaseUrl: string
  parsed?: ParsedBusinessIntent
  placeId?: string
  details?: PlaceDetails
  reviewAnalysis?: ReviewAnalysis
  photoNotes?: string
  productImages: string[]
  draftCampaign?: Campaign
  campaign?: Campaign
  abort?: { body: Record<string, unknown> }
}

export function createImportCtx(input: BusinessImportInput, publicBaseUrl: string): ImportCtx {
  return { input, publicBaseUrl, productImages: [] }
}
