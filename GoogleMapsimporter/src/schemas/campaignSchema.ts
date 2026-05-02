import { z } from 'zod'

export const ObjectiveTypeSchema = z.enum([
  'generate_leads',
  'sell_direct',
  'brand_awareness',
  'get_dms',
  'limited_offer',
  'launch_product',
  'local_clients',
  'other',
])

export const AwarenessSchema = z.enum(['cold', 'warm', 'hot'])

export const AggressivenessSchema = z.enum(['soft', 'medium', 'strong'])

export const ALLOWED_FORMATS = ['4:5', '9:16', '1:1', '16:9'] as const

export const FormatEnumSchema = z.enum(ALLOWED_FORMATS)

export const CampaignLanguageSchema = z.enum(['fr', 'en', 'bilingual'])

export const CampaignSchema = z
  .object({
    company: z.object({
      companyName: z.string().min(2),
      website: z.string().url().optional(),
      industry: z.string().min(2),
      shortDescription: z.string().min(10),
      mainOffer: z.string().min(3),
      priceRange: z.string().optional(),
      targetGeo: z.string().min(2),
      language: CampaignLanguageSchema,
    }),
    objective: z.object({
      type: ObjectiveTypeSchema,
      customObjective: z.string().optional(),
    }),
    audience: z.object({
      idealCustomer: z.string().min(3),
      mainProblem: z.string().min(3),
      mainDesire: z.string().min(3),
      frequentObjections: z.string().min(3),
      awarenessLevel: AwarenessSchema,
    }),
    style: z.object({
      desiredTones: z.array(z.string().min(1)).min(1),
      marketingAggressiveness: AggressivenessSchema,
      visualStyle: z.string().min(3),
      brandColors: z.string().min(3),
      wordsToAvoid: z.string().optional().default(''),
      mandatoryWords: z.string().optional().default(''),
    }),
    formats: z.array(FormatEnumSchema).min(1).max(4),
    assets: z.object({
      productImages: z.array(z.string().min(1)),
      logo: z.string().optional(),
      oldAds: z.array(z.string().min(1)).default([]),
      freeNotes: z.string().optional(),
    }),
  })
  .strict()
