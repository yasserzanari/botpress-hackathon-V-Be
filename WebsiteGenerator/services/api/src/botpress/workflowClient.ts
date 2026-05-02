import {
  generateWebsiteWorkflow,
  GenerationMetaSchema,
  QualityReportSchema,
  WebsiteInputSchema,
  type GenerateWebsiteResult,
  type WebsiteInput,
} from '@website-generator/adk'

export type WorkflowClientOptions = {
  generatedSitesRoot: string
  maxFixIterations: number
  botpressBridgeUrl?: string
  botpressBridgeTimeoutMs?: number
}

async function generateWebsiteViaBridge(
  validated: WebsiteInput,
  opts: WorkflowClientOptions,
): Promise<GenerateWebsiteResult> {
  const bridgeUrl = opts.botpressBridgeUrl!.trim()
  const base = bridgeUrl.replace(/\/$/, '')
  const timeoutMs = opts.botpressBridgeTimeoutMs ?? 120_000
  const controller = new AbortController()
  const kill = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const res = await fetch(`${base}/internal/run-generate-website`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ input: validated }),
      signal: controller.signal,
    })

    const text = await res.text()
    let body: unknown
    try {
      body = JSON.parse(text)
    } catch {
      body = null
    }

    if (!res.ok) {
      const detail =
        typeof body === 'object' && body !== null && 'error' in body
          ? String((body as any).error)
          : text.slice(0, 500)
      throw new Error(`BRIDGE_UNAVAILABLE: le bridge a répondu ${res.status}: ${detail}`)
    }

    const parsed = body as Partial<GenerateWebsiteResult>
    if (!parsed?.success || !parsed.projectId || !parsed.qualityReport || !Array.isArray(parsed.files)) {
      throw new Error(`BRIDGE_UNAVAILABLE: réponse bridge invalide`)
    }

    const qr = QualityReportSchema.safeParse(parsed.qualityReport)
    if (!qr.success) {
      throw new Error(`BRIDGE_UNAVAILABLE: quality-report invalide (${qr.error.message})`)
    }
    if (qr.data.projectId !== parsed.projectId) {
      throw new Error(`BRIDGE_UNAVAILABLE: incohérence projectId entre corps et quality-report`)
    }

    const gm = GenerationMetaSchema.safeParse((parsed as { generationMeta?: unknown }).generationMeta)

    return {
      success: true,
      projectId: parsed.projectId,
      files: parsed.files,
      qualityReport: qr.data,
      ...(gm.success ? { generationMeta: gm.data } : {}),
    }
  } catch (e: any) {
    const name = e?.name
    const msg = String(e?.message || e)
    if (name === 'AbortError' || msg.includes('aborted')) {
      throw new Error(`BRIDGE_UNAVAILABLE: timeout après ${timeoutMs}ms`)
    }
    if (msg.includes('fetch failed') || msg.includes('ECONNREFUSED') || msg.includes('ENOTFOUND')) {
      throw new Error(`BRIDGE_UNAVAILABLE: impossible de joindre ${base} (${msg})`)
    }
    throw e
  } finally {
    clearTimeout(kill)
  }
}

/**
 * Tente le bridge Botpress si `BOTPRESS_BRIDGE_URL` est défini ;
 * en cas d’échec (port occupé, timeout, erreur HTTP) → workflow **`@website-generator/adk`** local pour que POST `/api/generate-website` fonctionne sans bridge.
 */
export async function runGenerateWebsiteWorkflow(
  input: unknown,
  opts: WorkflowClientOptions,
): Promise<GenerateWebsiteResult> {
  const validated = WebsiteInputSchema.parse(input)

  const localOpts = {
    generatedSitesRoot: opts.generatedSitesRoot,
    maxFixIterations: opts.maxFixIterations,
  }

  const bridgeUrl = opts.botpressBridgeUrl?.trim()
  if (!bridgeUrl) {
    return await generateWebsiteWorkflow(validated, localOpts)
  }

  try {
    return await generateWebsiteViaBridge(validated, opts)
  } catch (e: unknown) {
    const msg = String(e instanceof Error ? e.message : e)
    if (msg.startsWith('BRIDGE_UNAVAILABLE')) {
      console.warn('[WG api] Bridge indisponible — bascule workflow ADK local:', msg.slice(0, 240))
      return await generateWebsiteWorkflow(validated, localOpts)
    }
    throw e
  }
}
