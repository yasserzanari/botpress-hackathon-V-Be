import { validateCampaignJson as validateCampaignJsonSvc } from '../../services/validationService.js'
import type { ImportCtx } from '../importCtx.js'

export function validateCampaignJson(ctx: ImportCtx): void {
  if (!ctx.draftCampaign) throw new Error('inferCampaignFields doit précéder validateCampaignJson')
  ctx.campaign = validateCampaignJsonSvc(ctx.draftCampaign)
}
