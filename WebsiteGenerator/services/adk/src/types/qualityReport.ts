import { z } from 'zod'

export const QualityCheckSchema = z.object({
  pass: z.boolean(),
  details: z.array(z.string()).default([]),
})

export const QualityReportSchema = z.object({
  projectId: z.string().min(1),
  designScore: z.number().min(0).max(100),
  contentScore: z.number().min(0).max(100),
  responsiveScore: z.number().min(0).max(100),
  errorsDetected: z.array(z.string()),
  fixesApplied: z.array(z.string()),
  checks: z.object({
    sections: QualityCheckSchema,
    images: QualityCheckSchema,
    responsive: QualityCheckSchema,
    noLoremIpsum: QualityCheckSchema,
    animations: QualityCheckSchema,
    ctas: QualityCheckSchema,
  }),
  /** Résumé vision / brief créatif (agent Botpress). */
  visionSummary: z.string().optional(),
  visionSource: z.string().optional(),
})

export type QualityReport = z.infer<typeof QualityReportSchema>

