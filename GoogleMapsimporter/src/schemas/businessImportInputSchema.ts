import { z } from 'zod'

export const FormatHintEnum = z.enum(['4:5', '9:16', '1:1', '16:9'])

export const BusinessImportInputSchema = z.object({
  input: z.string().min(1).describe('URL Maps, place_id ou nom commercial'),
  preferredLanguage: z.enum(['fr', 'en', 'bilingual']).optional(),
  targetGeoFallback: z.string().min(2).optional(),
  objectiveHint: z.string().optional(),
  formatHints: z.array(FormatHintEnum).min(1).max(4).optional(),
})

export type BusinessImportInput = z.infer<typeof BusinessImportInputSchema>
