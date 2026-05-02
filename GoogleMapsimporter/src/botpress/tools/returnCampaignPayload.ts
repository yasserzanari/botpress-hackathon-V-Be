import type { ImportCtx } from '../importCtx.js'

export function returnCampaignPayload(ctx: ImportCtx): void {
  if (!ctx.campaign) throw new Error('validateCampaignJson doit précéder returnCampaignPayload')
}
