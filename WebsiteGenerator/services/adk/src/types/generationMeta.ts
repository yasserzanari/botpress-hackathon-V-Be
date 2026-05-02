import { z } from 'zod'

export const GenerationMetaSchema = z.object({
  orchestrator: z.enum(['adk_execute', 'sequential_tools', 'legacy_workflow']),
  visionSource: z.enum(['cognitive_vision', 'heuristic_fallback', 'none']).optional(),
  htmlMode: z.enum(['cognitive_html', 'deterministic_fallback', 'deterministic_template']),
  cognitiveVisionAttempted: z.boolean(),
  cognitiveVisionOk: z.boolean(),
  cognitiveHtmlAttempted: z.boolean(),
  cognitiveHtmlOk: z.boolean(),
  strictRequireCognitiveVision: z.boolean(),
  strictRequireCognitiveHtml: z.boolean(),
  themeTokensApplied: z.boolean(),
})

export type GenerationMeta = z.infer<typeof GenerationMetaSchema>
