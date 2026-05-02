import type { z } from 'zod'
import type { CampaignSchema } from '../schemas/campaignSchema.js'

export type Campaign = z.infer<typeof CampaignSchema>

export type ObjectiveType = Campaign['objective']['type']
export type CampaignLanguage = Campaign['company']['language']
