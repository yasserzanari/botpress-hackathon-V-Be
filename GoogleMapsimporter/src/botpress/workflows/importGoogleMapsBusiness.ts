import type { Campaign } from '../../types/campaign.js'
import { BusinessImportInputSchema } from '../../schemas/businessImportInputSchema.js'
import { assertGoogleMapsApiKeyPresent, GoogleMapsApiError } from '../../services/googleMapsService.js'
import { createImportCtx } from '../importCtx.js'
import { runImportGoogleMapsBusinessSequential } from './importGoogleMapsBusinessSequential.js'

export type ImportGoogleMapsBusinessResult =
  | { ok: true; campaign: Campaign }
  | { ok: false; body: Record<string, unknown> }

/**
 * Workflow ADK `importGoogleMapsBusiness` : même séquence que les tools déclarés dans `importerAdkTools.ts`,
 * exécutée ici de façon déterministe (compatible tests sans résoudre la chaîne optionnelle ZAI).
 */
export async function executeImportGoogleMapsBusinessWorkflow(
  rawInput: unknown,
  opts: { publicBaseUrl: string },
): Promise<ImportGoogleMapsBusinessResult> {
  const parsed = BusinessImportInputSchema.safeParse(rawInput)
  if (!parsed.success) {
    return {
      ok: false,
      body: {
        error: 'INVALID_INPUT',
        message: parsed.error.message,
      },
    }
  }

  try {
    assertGoogleMapsApiKeyPresent()
  } catch {
    return {
      ok: false,
      body: {
        error: 'MISSING_GOOGLE_MAPS_API_KEY',
        message: 'GOOGLE_MAPS_API_KEY environment variable is missing.',
      },
    }
  }

  const ctx = createImportCtx(parsed.data, opts.publicBaseUrl)

  try {
    const stopped = await runImportGoogleMapsBusinessSequential(ctx)
    if (stopped) return { ok: false, body: stopped.body }

    if (!ctx.campaign) {
      return { ok: false, body: { error: 'INTERNAL_ERROR', message: 'Campaign payload missing after workflow.' } }
    }

    return { ok: true, campaign: ctx.campaign }
  } catch (e) {
    if (e instanceof GoogleMapsApiError) {
      return {
        ok: false,
        body: {
          error: 'GOOGLE_MAPS_API_ERROR',
          message: 'Google Maps API request failed.',
          detail: e.message,
        },
      }
    }
    return {
      ok: false,
      body: {
        error: 'INTERNAL_ERROR',
        message: e instanceof Error ? e.message : 'Unexpected workflow error.',
      },
    }
  }
}
