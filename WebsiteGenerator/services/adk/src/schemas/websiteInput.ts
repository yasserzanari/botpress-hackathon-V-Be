import { z } from 'zod'

const AssetRef = z.object({
  path: z.string().min(1),
  alt: z.string().optional(),
})

export const WebsiteInputSchema = z.object({
  business: z.object({
    name: z.string().min(1),
    tagline: z.string().min(1),
    industry: z.string().min(1).optional().default('Software'),
    tone: z.string().min(1).optional().default('premium'),
  }),
  content: z
    .object({
      sections: z
        // Zod v4: record(keySchema, valueSchema)
        .record(z.string(), z.unknown())
        .optional()
        .default({}),
    })
    .default({ sections: {} }),
  assets: z.object({
    logo: AssetRef.optional(),
    hero: AssetRef.optional(),
    gallery: z.array(AssetRef).optional().default([]),
  }),
})

export type WebsiteInput = z.infer<typeof WebsiteInputSchema>

