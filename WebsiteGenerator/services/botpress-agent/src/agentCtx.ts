import type { WebsiteInput } from '@website-generator/adk'
import type { CopiedAssets } from '@website-generator/adk'
import type { QualityReport } from '@website-generator/adk'
import type { HtmlValidationResult } from '@website-generator/adk'
import type { ThemeTokens } from '@website-generator/adk'

export type VisionBrandReport = {
  mood: string
  visualStyle: string
  paletteSummary: string[]
  typographyDirection: string
  layoutHints: string[]
  creativeBrief: string
  notes: string[]
  source: 'cognitive_vision' | 'heuristic_fallback'
  /** Direction courte pour le prompt HTML (optionnel). */
  tailwindMood?: string
  primaryColor?: string
  accentColor?: string
  backgroundBase?: string
  gradientA?: string
  gradientB?: string
}

export class WebsiteAgentCtx {
  rawInput: unknown
  generatedSitesRoot: string
  maxFixIterations: number

  normalized?: WebsiteInput
  projectId?: string
  rewriteMap?: Map<string, string>
  copiedAssets?: CopiedAssets
  visionReport?: VisionBrandReport
  htmlDraft?: string
  /** Synthèse tokens / layout après vision (outil design_landing_plan). */
  designPlanSummary?: string
  htmlFromCognitive?: boolean
  themeTokens?: ThemeTokens
  themeTokensApplied?: boolean
  cognitiveVisionAttempted?: boolean
  cognitiveVisionOk?: boolean
  cognitiveHtmlAttempted?: boolean
  cognitiveHtmlOk?: boolean
  lastValidation?: HtmlValidationResult
  fixesApplied: string[] = []
  qualityReport?: QualityReport

  constructor(rawInput: unknown, generatedSitesRoot: string, maxFixIterations: number) {
    this.rawInput = rawInput
    this.generatedSitesRoot = generatedSitesRoot
    this.maxFixIterations = maxFixIterations
  }
}
