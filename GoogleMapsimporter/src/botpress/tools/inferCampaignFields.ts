import { mapGooglePlaceToCampaign } from '../../services/campaignMapper.js'
import type { ImportCtx } from '../importCtx.js'

export function inferCampaignFields(ctx: ImportCtx): void {
  if (!ctx.details || !ctx.reviewAnalysis) throw new Error('analyzeReviews doit précéder inferCampaignFields')

  ctx.draftCampaign = mapGooglePlaceToCampaign({
    details: ctx.details,
    analysis: ctx.reviewAnalysis,
    input: ctx.input,
    productImages: ctx.productImages,
    photoNotes: ctx.photoNotes,
  })
}
