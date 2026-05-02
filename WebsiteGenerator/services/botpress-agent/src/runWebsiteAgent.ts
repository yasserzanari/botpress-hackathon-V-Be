import { standaloneBotpressCredentialsOk } from './loadBotpressEnv.js'
import '../agent.config.js'

import { z } from '@botpress/sdk'
import { adk, Autonomous, client } from '@botpress/runtime'
import {
  GenerationMetaSchema,
  type GenerateWebsiteOptions,
  type GenerateWebsiteResult,
  type GenerationMeta,
} from '@website-generator/adk'

import { WebsiteAgentCtx } from './agentCtx.js'
import { createWebsiteTools } from './tools/createWebsiteTools.js'

const FILES = ['index.html', 'content.json', 'assets.json', 'README.md', 'quality-report.json'] as const

function envFlag(name: string): boolean {
  const v = process.env[name]?.trim().toLowerCase()
  return v === '1' || v === 'true' || v === 'yes'
}

function metaForAgent(ctx: WebsiteAgentCtx, orchestrator: 'adk_execute' | 'sequential_tools'): GenerationMeta {
  return GenerationMetaSchema.parse({
    orchestrator,
    visionSource: ctx.visionReport?.source,
    htmlMode: ctx.htmlFromCognitive ? 'cognitive_html' : 'deterministic_fallback',
    cognitiveVisionAttempted: ctx.cognitiveVisionAttempted ?? false,
    cognitiveVisionOk: ctx.cognitiveVisionOk ?? false,
    cognitiveHtmlAttempted: ctx.cognitiveHtmlAttempted ?? false,
    cognitiveHtmlOk: ctx.cognitiveHtmlOk ?? false,
    strictRequireCognitiveVision: envFlag('WEBSITE_GEN_REQUIRE_COGNITIVE_VISION'),
    strictRequireCognitiveHtml: envFlag('WEBSITE_GEN_REQUIRE_COGNITIVE_HTML'),
    themeTokensApplied: ctx.themeTokensApplied ?? false,
  })
}

async function runToolsSequentially(
  tools: InstanceType<typeof Autonomous.Tool>[],
): Promise<void> {
  let i = 0
  for (const t of tools) {
    await t.execute({}, { callId: `manual-${i++}` })
  }
}

export async function runWebsiteAgent(
  rawInput: unknown,
  opts: GenerateWebsiteOptions,
): Promise<GenerateWebsiteResult> {
  const maxFixIterations = opts.maxFixIterations ?? 3
  const ctx = new WebsiteAgentCtx(rawInput, opts.generatedSitesRoot, maxFixIterations)
  const tools = createWebsiteTools(ctx)

  const siteDone = new Autonomous.Exit({
    name: 'website_ready',
    description:
      'À utiliser uniquement après avoir appelé save_project_files avec succès. Fournir projectId et la liste files.',
    schema: z.object({
      projectId: z.string(),
      files: z.array(z.string()),
    }),
  })

  const instructions =
    `Tu es un orchestrateur worker Botpress ADK. Tu dois produire une landing page sur disque.\n` +
    `Appelle les tools dans cet ordre exact (exactement une fois chacun, sauf erreur récupérable) :\n` +
    `1) prepare_assets\n` +
    `2) vision_analyze_brand\n` +
    `3) design_landing_plan\n` +
    `4) generate_landing_html\n` +
    `5) validate_and_fix_html\n` +
    `6) save_project_files\n` +
    `Ensuite termine avec l'exit website_ready en renvoyant projectId (celui retourné par prepare_assets) et files retournés par save_project_files.\n` +
    `Ne télécharge pas de contenu externe hors URLs déjà présentes dans le JSON utilisateur. Pas de scraping Google Maps.`

  const skipLlm =
    process.env.WEBSITE_GEN_AGENT_SKIP_LLM === '1' || process.env.WEBSITE_GEN_AGENT_SKIP_LLM === 'true'
  const sdkStrict =
    process.env.WEBSITE_GEN_BOTPRESS_SDK_STRICT === '1' ||
    process.env.WEBSITE_GEN_BOTPRESS_SDK_STRICT === 'true'
  const verbose = process.env.WEBSITE_GEN_AGENT_VERBOSE === '1'

  if (verbose && skipLlm) {
    // eslint-disable-next-line no-console
    console.warn('[website-agent] WEBSITE_GEN_AGENT_SKIP_LLM actif → enchaînement direct des Tools (sans adk.execute LLM)')
  }

  if (!skipLlm) {
    try {
      const result = await adk.execute({
        instructions,
        tools,
        exits: [siteDone],
        iterations: Number(process.env.WEBSITE_GEN_AGENT_ITERATIONS || 28),
        client,
      } as Parameters<typeof adk.execute>[0])

      if (result.isSuccess() && result.is(siteDone) && ctx.qualityReport && ctx.projectId) {
        const out = result.output
        const projectId = out.projectId === ctx.projectId ? out.projectId : ctx.projectId
        const filesOut =
          Array.isArray(out.files) && out.files.length >= FILES.length ? out.files : [...FILES]
        return {
          success: true,
          projectId,
          files: filesOut,
          qualityReport: ctx.qualityReport,
          generationMeta: metaForAgent(ctx, 'adk_execute'),
        }
      }

      const detail =
        `succès=${result.isSuccess()}, exit=${result.is(siteDone) ? 'website_ready' : 'autre'}, ` +
        `qualityReport=${Boolean(ctx.qualityReport)}, projectId=${Boolean(ctx.projectId)}`
      const msg = `adk.execute Botpress SDK n’a pas terminé correctement (${detail}).`

      if (sdkStrict) {
        throw new Error(`WEBSITE_GEN_BOTPRESS_SDK_STRICT: ${msg}`)
      }
      if (verbose || standaloneBotpressCredentialsOk()) {
        // eslint-disable-next-line no-console
        console.warn('[website-agent]', msg, '→ fallback Tools séquentiels.')
      }
    } catch (e) {
      if (sdkStrict) {
        const wrapped =
          e instanceof Error ? e : new Error(typeof e === 'string' ? e : JSON.stringify(e))
        wrapped.message = `WEBSITE_GEN_BOTPRESS_SDK_STRICT: ${wrapped.message}`
        throw wrapped
      }
      if (verbose) {
        // eslint-disable-next-line no-console
        console.warn('[website-agent] adk.execute indisponible ou erreur → fallback Tools séquentiels:', e)
      }
    }
  }

  await runToolsSequentially(tools)

  if (!ctx.qualityReport || !ctx.projectId) {
    throw new Error('Échec pipeline agent: rapport qualité ou projectId manquant après exécution des tools.')
  }

  return {
    success: true,
    projectId: ctx.projectId,
    files: [...FILES],
    qualityReport: ctx.qualityReport,
    generationMeta: metaForAgent(ctx, 'sequential_tools'),
  }
}
