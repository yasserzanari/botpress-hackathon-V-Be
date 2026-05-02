import { nanoid } from 'nanoid'
import { WebsiteInputSchema, type WebsiteInput } from '../schemas/websiteInput.js'
import { QualityReportSchema, type QualityReport } from '../types/qualityReport.js'
import { GenerationMetaSchema, type GenerationMeta } from '../types/generationMeta.js'
import { normalizeInput } from '../actions/normalizeInput.js'
import { enhanceContent } from '../actions/enhanceContent.js'
import { generateWebsiteHtml } from '../actions/generateWebsiteHtml.js'
import { validateHtmlQuality } from '../actions/validateHtmlQuality.js'
import { autoFixHtml } from '../actions/autoFixHtml.js'
import { copyAssetsToProject, rewriteHtmlAssetPaths } from '../actions/copyAssets.js'
import { saveProject } from '../actions/saveProject.js'
import { heuristicThemeFromInput } from '../theme/heuristicThemeFromInput.js'
import path from 'node:path'
import fs from 'node:fs/promises'

export type GenerateWebsiteOptions = {
  generatedSitesRoot: string
  maxFixIterations?: number
}

export type GenerateWebsiteResult = {
  success: true
  projectId: string
  files: string[]
  qualityReport: QualityReport
  generationMeta?: GenerationMeta
}

const FILES = ['index.html', 'content.json', 'assets.json', 'README.md', 'quality-report.json'] as const

export async function generateWebsiteWorkflow(rawInput: unknown, opts: GenerateWebsiteOptions): Promise<GenerateWebsiteResult> {
  const parsed = WebsiteInputSchema.parse(rawInput)
  const input: WebsiteInput = normalizeInput(parsed)

  const projectId = `proj_${nanoid(10)}`
  const maxFixIterations = opts.maxFixIterations ?? 3

  const enriched = enhanceContent(input)
  const theme = heuristicThemeFromInput(input)
  const gen = generateWebsiteHtml(input, enriched, theme)

  const generationMeta: GenerationMeta = GenerationMetaSchema.parse({
    orchestrator: 'legacy_workflow',
    visionSource: 'none',
    htmlMode: 'deterministic_template',
    cognitiveVisionAttempted: false,
    cognitiveVisionOk: false,
    cognitiveHtmlAttempted: false,
    cognitiveHtmlOk: false,
    strictRequireCognitiveVision: false,
    strictRequireCognitiveHtml: false,
    themeTokensApplied: true,
  })

  // Create project dirs early so we can copy assets before final HTML write
  const projectDir = path.join(opts.generatedSitesRoot, projectId)
  const assetsDir = path.join(projectDir, 'assets')
  await fs.mkdir(assetsDir, { recursive: true })

  const { copied, rewriteMap } = await copyAssetsToProject(input, assetsDir)
  let html = rewriteHtmlAssetPaths(gen.html, rewriteMap)

  const fixesApplied: string[] = []
  let lastValidation = validateHtmlQuality(html, { ...input, assets: { ...input.assets, gallery: input.assets.gallery } })

  let iter = 0
  while (iter < maxFixIterations && lastValidation.errors.length > 0) {
    const fixed = autoFixHtml(html, input, lastValidation)
    html = fixed.html
    fixesApplied.push(...fixed.fixesApplied)
    lastValidation = validateHtmlQuality(html, input)
    iter += 1
  }

  const errorsDetected = lastValidation.errors
  const qualityReport: QualityReport = QualityReportSchema.parse({
    projectId,
    designScore: lastValidation.scores.designScore,
    contentScore: lastValidation.scores.contentScore,
    responsiveScore: lastValidation.scores.responsiveScore,
    errorsDetected,
    fixesApplied,
    checks: lastValidation.checks,
  })

  await saveProject({
    rootDir: opts.generatedSitesRoot,
    projectId,
    html,
    input,
    copiedAssets: copied,
    qualityReport,
  })

  return {
    success: true,
    projectId,
    files: [...FILES],
    qualityReport,
    generationMeta,
  }
}

