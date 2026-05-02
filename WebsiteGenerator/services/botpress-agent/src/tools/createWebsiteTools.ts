import fs from 'node:fs/promises'
import path from 'node:path'
import { z } from '@botpress/sdk'
import { Autonomous, Cognitive, client } from '@botpress/runtime'
import {
  WebsiteInputSchema,
  normalizeInput,
  enhanceContent,
  generateWebsiteHtml,
  validateHtmlQuality,
  autoFixHtml,
  copyAssetsToProject,
  rewriteHtmlAssetPaths,
  saveProject,
  QualityReportSchema,
  heuristicThemeFromInput,
  normalizeThemeTokens,
  applyThemeTokensToHtml,
  type WebsiteInput,
  type ThemeTokens,
} from '@website-generator/adk'
import { nanoid } from 'nanoid'

import type { VisionBrandReport } from '../agentCtx.js'
import { WebsiteAgentCtx } from '../agentCtx.js'

const MAX_INLINE_IMAGE_BYTES = 900_000

function envFlag(name: string): boolean {
  const v = process.env[name]?.trim().toLowerCase()
  return v === '1' || v === 'true' || v === 'yes'
}

function resolveThemeTokens(vision: VisionBrandReport, input: WebsiteInput): ThemeTokens {
  const partial: Partial<ThemeTokens> = {
    backgroundBase: vision.backgroundBase,
    primaryColor: vision.primaryColor,
    accentColor: vision.accentColor,
    gradientA: vision.gradientA,
    gradientB: vision.gradientB,
  }
  const count = Object.values(partial).filter(Boolean).length
  if (count === 0) return heuristicThemeFromInput(input)
  return normalizeThemeTokens(partial)
}

function guessMime(filePath: string) {
  const ext = path.extname(filePath).toLowerCase()
  if (ext === '.png') return 'image/png'
  if (ext === '.webp') return 'image/webp'
  if (ext === '.gif') return 'image/gif'
  if (ext === '.svg') return 'image/svg+xml'
  return 'image/jpeg'
}

async function fileToDataUrl(absPath: string): Promise<{ dataUrl: string; skippedReason?: string }> {
  try {
    const st = await fs.stat(absPath)
    if (st.size > MAX_INLINE_IMAGE_BYTES) {
      return { dataUrl: '', skippedReason: `fichier trop volumineux (${st.size}b)` }
    }
    const buf = await fs.readFile(absPath)
    const mime = guessMime(absPath)
    return { dataUrl: `data:${mime};base64,${buf.toString('base64')}` }
  } catch (e) {
    return { dataUrl: '', skippedReason: String(e) }
  }
}

function heuristicVision(input: WebsiteInput): VisionBrandReport {
  const tone = input.business.tone ?? 'premium'
  const industry = input.business.industry ?? 'Software'
  const ht = heuristicThemeFromInput(input)
  return {
    mood: `${tone}, orienté conversion`,
    visualStyle: `${industry} — SaaS moderne`,
    paletteSummary: ['neutres profonds', 'accent néon subtil', 'surfaces glass'],
    typographyDirection: 'Sans grandes familles: titres bold serrés, sous-textes lisibles',
    layoutHints: ['hero asymétrique', 'cards glass', 'grille responsive forte'],
    creativeBrief:
      `Renforcer "${input.business.tagline}" avec hiérarchie premium, gradients doux, glassmorphism léger et CTA très visibles.`,
    notes: ["Mode fallback (pas d'analyse vision LLM disponible ou erreur d'API)."],
    tailwindMood: `${tone}, glassmorphism`,
    backgroundBase: ht.backgroundBase,
    primaryColor: ht.primaryColor,
    accentColor: ht.accentColor,
    gradientA: ht.gradientA,
    gradientB: ht.gradientB,
    source: 'heuristic_fallback',
  }
}

function parseJsonFromModel(content: unknown): any {
  let text = ''
  if (typeof content === 'string') text = content
  else if (Array.isArray(content)) {
    const t = content.find((p: any) => p?.type === 'text')
    text = String(t?.text ?? '')
  }
  text = text.trim()
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/)
  if (fence) text = fence[1].trim()
  return JSON.parse(text)
}

async function cognitiveVisionBrand(input: WebsiteInput, imagePaths: string[]): Promise<VisionBrandReport | null> {
  try {
    const cognitive = new Cognitive({ client })
    const hexOpt = z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional()
    const VisionJsonSchema = z.object({
      mood: z.string().catch(''),
      visualStyle: z.string().catch(''),
      paletteSummary: z.array(z.string()).catch([]),
      typographyDirection: z.string().catch(''),
      layoutHints: z.array(z.string()).catch([]),
      creativeBrief: z.string().catch(''),
      notes: z.array(z.string()).catch([]),
      tailwindMood: z.string().optional(),
      primaryColor: hexOpt,
      accentColor: hexOpt,
      backgroundBase: hexOpt,
      gradientA: hexOpt,
      gradientB: hexOpt,
    })

    const parts: Array<{ type: 'text' | 'image'; text?: string; url?: string; mimeType?: string }> = [
      {
        type: 'text',
        text:
          `Tu es un directeur artistique senior. Analyse les images pour déduire palette dominante, ambiance, niveau de contraste, style UI (flat/glass/photo), et une direction créative pour une landing Tailwind CDN.\n` +
          `Business:\n${JSON.stringify(input.business, null, 2)}\n` +
          `Réponds STRICTEMENT en JSON avec les clés:\n` +
          `- mood, visualStyle, paletteSummary (tableau de strings), typographyDirection, layoutHints (tableau), creativeBrief (string), notes (tableau)\n` +
          `- tailwindMood (string court, ambiance pour classes Tailwind)\n` +
          `- primaryColor, accentColor, backgroundBase, gradientA, gradientB : chaques couleur au format hex strict "#RRGGBB" (obligatoire si tu déduis une palette depuis les visuels)\n`,
      },
    ]

    for (const p of imagePaths) {
      const { dataUrl, skippedReason } = await fileToDataUrl(p)
      if (!dataUrl) {
        parts.push({ type: 'text', text: `\n(Image ignorée ${path.basename(p)}: ${skippedReason})\n` })
        continue
      }
      parts.push({ type: 'image', mimeType: guessMime(p), url: dataUrl })
    }

    const visionModel =
      process.env.WEBSITE_GEN_VISION_MODEL || 'openai:gpt-4o-2024-11-20'

    const res = await cognitive.generateContent({
      model: visionModel as any,
      responseFormat: 'json_object',
      messages: [
        {
          role: 'user',
          type: 'multipart',
          content: parts,
        },
      ],
    })

    const raw = res.output.choices[0]?.content
    const loose = parseJsonFromModel(raw as any)
    const vr = VisionJsonSchema.safeParse(loose)
    if (!vr.success) return null
    const data = vr.data
    return {
      mood: data.mood,
      visualStyle: data.visualStyle,
      paletteSummary: data.paletteSummary,
      typographyDirection: data.typographyDirection,
      layoutHints: data.layoutHints,
      creativeBrief: data.creativeBrief,
      notes: data.notes,
      tailwindMood: data.tailwindMood,
      primaryColor: data.primaryColor,
      accentColor: data.accentColor,
      backgroundBase: data.backgroundBase,
      gradientA: data.gradientA,
      gradientB: data.gradientB,
      source: 'cognitive_vision',
    }
  } catch {
    return null
  }
}

async function cognitiveGenerateHtml(prompt: string): Promise<string | null> {
  try {
    const cognitive = new Cognitive({ client })
    const model =
      process.env.WEBSITE_GEN_HTML_MODEL ||
      process.env.WEBSITE_GEN_AUTONOMOUS_MODEL ||
      'openai:gpt-4o-mini-2024-07-18'

    const res = await cognitive.generateContent({
      model: model as any,
      responseFormat: 'json_object',
      messages: [
        {
          role: 'user',
          content:
            `${prompt}\nRéponds STRICTEMENT en JSON: {"html":"<string HTML complète échappée pour JSON>"}.\nLe champ html doit être une seule chaîne avec DOCTYPE.`,
        },
      ],
    })

    const raw = res.output.choices[0]?.content
    const parsed = parseJsonFromModel(raw as any)
    const html = String(parsed.html ?? '')
    return html.includes('<!doctype') || html.includes('<html') ? html : null
  } catch {
    return null
  }
}

function buildDesignPlanSummary(input: WebsiteInput, vision: VisionBrandReport): string {
  return JSON.stringify(
    {
      rhythm: ['py-24 md:py-32 sections hero', 'gap-8 grille benefits/gallery'],
      surfaces: 'glass + slate/zinc fondu + halo radial léger',
      accents: vision.paletteSummary.slice(0, 4),
      typography: vision.typographyDirection,
      motifs: vision.layoutHints,
      tailwindMood: vision.tailwindMood,
      heroAngle: vision.creativeBrief.slice(0, 400),
      businessTone: input.business.tone,
    },
    null,
    2,
  )
}

export function createWebsiteTools(ctx: WebsiteAgentCtx): InstanceType<typeof Autonomous.Tool>[] {
  const hexToolOpt = z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional()
  const VisionSchema = z.object({
    mood: z.string(),
    visualStyle: z.string(),
    paletteSummary: z.array(z.string()),
    typographyDirection: z.string(),
    layoutHints: z.array(z.string()),
    creativeBrief: z.string(),
    notes: z.array(z.string()),
    source: z.enum(['cognitive_vision', 'heuristic_fallback']),
    tailwindMood: z.string().optional(),
    primaryColor: hexToolOpt,
    accentColor: hexToolOpt,
    backgroundBase: hexToolOpt,
    gradientA: hexToolOpt,
    gradientB: hexToolOpt,
  })

  const prepare = new Autonomous.Tool({
    name: 'prepare_assets',
    description:
      'Valide le JSON (Zod), normalise, crée projectId, copie ou télécharge les assets dans generated-sites/{projectId}/assets et prépare la réécriture des chemins.',
    input: z.object({}),
    output: z.object({
      projectId: z.string(),
      copiedLogo: z.string().optional(),
      copiedHero: z.string().optional(),
      galleryCount: z.number(),
    }),
    handler: async () => {
      const parsed = WebsiteInputSchema.parse(ctx.rawInput)
      ctx.normalized = normalizeInput(parsed)
      ctx.projectId = `proj_${nanoid(10)}`
      const projectDir = path.join(ctx.generatedSitesRoot, ctx.projectId!)
      const assetsDir = path.join(projectDir, 'assets')
      await fs.mkdir(assetsDir, { recursive: true })
      const { copied, rewriteMap } = await copyAssetsToProject(ctx.normalized, assetsDir)
      ctx.copiedAssets = copied
      ctx.rewriteMap = rewriteMap
      return {
        projectId: ctx.projectId!,
        copiedLogo: copied.logo,
        copiedHero: copied.hero,
        galleryCount: copied.gallery.length,
      }
    },
  })

  const vision = new Autonomous.Tool({
    name: 'vision_analyze_brand',
    description:
      'Analyse visuelle (multimodal) des assets locaux pour déduire ambiance de marque, palette et direction créative.',
    input: z.object({}),
    output: VisionSchema,
    handler: async () => {
      if (!ctx.normalized || !ctx.projectId || !ctx.copiedAssets) {
        throw new Error('prepare_assets doit être exécuté avant')
      }

      const root = path.join(ctx.generatedSitesRoot, ctx.projectId)
      const paths: string[] = []
      const pushRel = (rel?: string) => {
        if (rel) paths.push(path.join(root, rel))
      }
      pushRel(ctx.copiedAssets.logo)
      pushRel(ctx.copiedAssets.hero)
      for (const g of ctx.copiedAssets.gallery.slice(0, 4)) pushRel(g)

      ctx.cognitiveVisionAttempted = true
      const strictVision = envFlag('WEBSITE_GEN_REQUIRE_COGNITIVE_VISION')
      const cognitiveReport = await cognitiveVisionBrand(ctx.normalized, paths)
      ctx.cognitiveVisionOk = Boolean(cognitiveReport)

      if (cognitiveReport) {
        ctx.visionReport = cognitiveReport
      } else if (strictVision) {
        throw new Error(
          `WEBSITE_GEN_REQUIRE_COGNITIVE_VISION: l’analyse Cognitive a échoué ou le JSON vision est invalide. ` +
            `Vérifie jeton/workspace Botpress Cloud, quotas AI Spend et assets lisibles.`,
        )
      } else {
        ctx.visionReport = heuristicVision(ctx.normalized)
      }

      ctx.themeTokens = resolveThemeTokens(ctx.visionReport, ctx.normalized)
      return ctx.visionReport
    },
  })

  const designPlan = new Autonomous.Tool({
    name: 'design_landing_plan',
    description:
      'Transforme le rapport vision en plan de design (rythme vertical, surfaces, accents) pour guider generate_landing_html.',
    input: z.object({}),
    output: z.object({ summaryChars: z.number() }),
    handler: async () => {
      if (!ctx.normalized || !ctx.visionReport) throw new Error('vision_analyze_brand doit précéder')
      ctx.designPlanSummary = buildDesignPlanSummary(ctx.normalized, ctx.visionReport)
      return { summaryChars: ctx.designPlanSummary.length }
    },
  })

  const generateHtmlTool = new Autonomous.Tool({
    name: 'generate_landing_html',
    description:
      'Conçoit et génère le fichier unique index.html (Tailwind CDN + animations IntersectionObserver + sections obligatoires) à partir du brief vision et du contenu enrichi.',
    input: z.object({}),
    output: z.object({ ok: z.boolean(), mode: z.enum(['cognitive_html', 'deterministic_fallback']) }),
    handler: async () => {
      if (!ctx.normalized || !ctx.visionReport || !ctx.designPlanSummary) {
        throw new Error('design_landing_plan doit précéder')
      }

      const enriched = enhanceContent(ctx.normalized)

      const prompt =
        `Tu es un designer/front-end elite. Produis un SEUL fichier HTML landing premium.\n` +
        `Contraintes STRICTES:\n` +
        `- Inclure <script src="https://cdn.tailwindcss.com"></script>\n` +
        `- Navbar sticky avec backdrop-blur + shadow au scroll (JS léger).\n` +
        `- Sections data-section obligatoires: navbar, hero, benefits, product, gallery, testimonials, cta, footer.\n` +
        `- Au moins 2 attributs data-cta sur des liens/boutons.\n` +
        `- Animations scroll via IntersectionObserver + classes .reveal / .is-visible.\n` +
        `- Responsive: utiliser classes sm:/md:/lg:/xl:\n` +
        `- Gradient background + glassmorphism (backdrop-blur, ring white/10).\n` +
        `- Utiliser les assets relatifs déjà préparés (chemins dans copiedAssets):\n` +
        `${JSON.stringify(ctx.copiedAssets, null, 2)}\n` +
        `- Logo img data-asset="logo", hero data-asset="hero", galerie img data-asset="gallery".\n` +
        `- Pas de lorem ipsum.\n` +
        `- Ton business: ${JSON.stringify(ctx.normalized.business, null, 2)}\n` +
        `- Contenu enrichi (structure): ${JSON.stringify(enriched, null, 2)}\n` +
        `- Brief vision:\n${JSON.stringify(ctx.visionReport, null, 2)}\n` +
        `- Ambiance Tailwind (tailwindMood): ${ctx.visionReport.tailwindMood ?? '(non fourni)'}\n` +
        `- Plan design (tokens / layout):\n${ctx.designPlanSummary}\n`

      ctx.cognitiveHtmlAttempted = true
      const strictHtml = envFlag('WEBSITE_GEN_REQUIRE_COGNITIVE_HTML')
      const cognitiveHtml = await cognitiveGenerateHtml(prompt)
      ctx.cognitiveHtmlOk = Boolean(cognitiveHtml)

      if (strictHtml && !cognitiveHtml) {
        throw new Error(
          `WEBSITE_GEN_REQUIRE_COGNITIVE_HTML: la génération HTML Cognitive a échoué ou la réponse ne contenait pas de HTML valide. ` +
            `Vérifie modèle (${process.env.WEBSITE_GEN_HTML_MODEL ?? process.env.WEBSITE_GEN_AUTONOMOUS_MODEL}), quotas et timeouts.`,
        )
      }

      const tokens = ctx.themeTokens ?? resolveThemeTokens(ctx.visionReport, ctx.normalized)
      ctx.themeTokens = tokens

      ctx.htmlFromCognitive = Boolean(cognitiveHtml)
      let html = cognitiveHtml ?? generateWebsiteHtml(ctx.normalized, enriched, tokens).html

      if (ctx.rewriteMap && ctx.rewriteMap.size > 0) {
        html = rewriteHtmlAssetPaths(html, ctx.rewriteMap)
      }

      html = applyThemeTokensToHtml(html, tokens)
      ctx.themeTokensApplied = true

      ctx.htmlDraft = html
      return {
        ok: true,
        mode: (ctx.htmlFromCognitive ? 'cognitive_html' : 'deterministic_fallback') as
          | 'cognitive_html'
          | 'deterministic_fallback',
      }
    },
  })

  const validateFix = new Autonomous.Tool({
    name: 'validate_and_fix_html',
    description:
      'Valide qualité HTML (sections, images, responsive, CTA, animations, lorem) et applique auto-fix jusqu’à max iterations.',
    input: z.object({}),
    output: z.object({
      designScore: z.number(),
      errorsRemaining: z.number(),
    }),
    handler: async () => {
      if (!ctx.normalized || !ctx.htmlDraft) throw new Error('generate_landing_html doit précéder')

      ctx.fixesApplied = []
      let html = ctx.htmlDraft
      let validation = validateHtmlQuality(html, ctx.normalized)

      let iter = 0
      while (iter < ctx.maxFixIterations && validation.errors.length > 0) {
        const fixed = autoFixHtml(html, ctx.normalized, validation)
        html = fixed.html
        ctx.fixesApplied.push(...fixed.fixesApplied)
        validation = validateHtmlQuality(html, ctx.normalized)
        iter += 1
      }

      ctx.htmlDraft = html
      ctx.lastValidation = validation

      ctx.qualityReport = QualityReportSchema.parse({
        projectId: ctx.projectId ?? 'unknown',
        designScore: validation.scores.designScore,
        contentScore: validation.scores.contentScore,
        responsiveScore: validation.scores.responsiveScore,
        errorsDetected: validation.errors,
        fixesApplied: ctx.fixesApplied,
        checks: validation.checks,
        visionSummary: ctx.visionReport?.creativeBrief,
        visionSource: ctx.visionReport?.source,
      })

      return {
        designScore: validation.scores.designScore,
        errorsRemaining: validation.errors.length,
      }
    },
  })

  const saveTool = new Autonomous.Tool({
    name: 'save_project_files',
    description:
      'Écrit index.html, content.json (input enrichi vision), assets.json, quality-report.json, README.md sous generated-sites/{projectId}/.',
    input: z.object({}),
    output: z.object({
      files: z.array(z.string()),
    }),
    handler: async () => {
      if (!ctx.normalized || !ctx.projectId || !ctx.htmlDraft || !ctx.copiedAssets || !ctx.qualityReport) {
        throw new Error('validate_and_fix_html doit précéder')
      }

      const contentPayload = {
        input: ctx.normalized,
        visionReport: ctx.visionReport,
        designPlanSummary: ctx.designPlanSummary,
        agentPipeline: 'botpress-adk-tools',
        htmlMode: ctx.htmlFromCognitive ? 'cognitive_html' : 'deterministic_fallback',
      }

      await saveProject({
        rootDir: ctx.generatedSitesRoot,
        projectId: ctx.projectId,
        html: ctx.htmlDraft,
        input: ctx.normalized,
        contentPayload,
        copiedAssets: ctx.copiedAssets,
        qualityReport: ctx.qualityReport,
      })

      return {
        files: ['index.html', 'content.json', 'assets.json', 'README.md', 'quality-report.json'],
      }
    },
  })

  return [prepare, vision, designPlan, generateHtmlTool, validateFix, saveTool]
}
