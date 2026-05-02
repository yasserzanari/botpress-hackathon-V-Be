import '../../agent.config.js'

import { Autonomous, z } from '@botpress/runtime'

import type { ImportCtx } from './importCtx.js'
import { parseUserBusinessInput } from './tools/parseUserBusinessInput.js'
import { searchGooglePlace } from './tools/searchGooglePlace.js'
import { fetchGooglePlaceDetails } from './tools/fetchGooglePlaceDetails.js'
import { fetchGooglePlacePhotos } from './tools/fetchGooglePlacePhotos.js'
import { analyzeReviews } from './tools/analyzeReviews.js'
import { inferCampaignFields } from './tools/inferCampaignFields.js'
import { validateCampaignJson } from './tools/validateCampaignJson.js'
import { returnCampaignPayload } from './tools/returnCampaignPayload.js'

/**
 * Tools Botpress ADK exécutés séquentiellement par le workflow `importGoogleMapsBusiness`
 * (équivalent hackathon au fallback séquentiel du générateur de sites).
 */
export function createGoogleMapsImporterTools(ctx: ImportCtx): InstanceType<typeof Autonomous.Tool>[] {
  const parseTool = new Autonomous.Tool({
    name: 'parseUserBusinessInput',
    description:
      'Normalise l’entrée utilisateur : URL Google Maps, place_id brut ou requête texte (nom + ville éventuelle).',
    input: z.object({}),
    output: z.object({ mode: z.enum(['place_id', 'text_query']) }),
    handler: async (): Promise<{ mode: 'place_id' | 'text_query' }> => {
      parseUserBusinessInput(ctx)
      return { mode: ctx.parsed!.kind === 'place_id' ? 'place_id' : 'text_query' }
    },
  })

  const searchTool = new Autonomous.Tool({
    name: 'searchGooglePlace',
    description:
      'Résout un lieu Google Maps via Places Text Search ou utilise directement un place_id extrait.',
    input: z.object({}),
    output: z.object({ resolved: z.boolean() }),
    handler: async () => {
      const abort = await searchGooglePlace(ctx)
      if (abort) ctx.abort = { body: abort.body }
      return { resolved: !abort }
    },
  })

  const detailsTool = new Autonomous.Tool({
    name: 'fetchGooglePlaceDetails',
    description:
      'Récupère les détails Places (avis, horaires, site web, géométrie, catégories, etc.).',
    input: z.object({}),
    output: z.object({ ok: z.boolean() }),
    handler: async () => {
      const err = await fetchGooglePlaceDetails(ctx)
      if (err) ctx.abort = { body: err }
      return { ok: !err }
    },
  })

  const photosTool = new Autonomous.Tool({
    name: 'fetchGooglePlacePhotos',
    description:
      'Construit jusqu’à 8 URLs proxy locales pour les références photo Places (sans inventer d’URLs).',
    input: z.object({}),
    output: z.object({ count: z.number() }),
    handler: async () => {
      fetchGooglePlacePhotos(ctx)
      return { count: ctx.productImages.length }
    },
  })

  const reviewsTool = new Autonomous.Tool({
    name: 'analyzeReviews',
    description:
      'Synthétise les thèmes des avis Google (forces, friction, tonalité, objections), sans copier les avis.',
    input: z.object({}),
    output: z.object({ analyzed: z.boolean() }),
    handler: async () => {
      analyzeReviews(ctx)
      return { analyzed: true }
    },
  })

  const inferTool = new Autonomous.Tool({
    name: 'inferCampaignFields',
    description:
      'Mappe la fiche Google + synthèses vers un brouillon JSON conforme au contrat campagne.',
    input: z.object({}),
    output: z.object({ ok: z.boolean() }),
    handler: async () => {
      inferCampaignFields(ctx)
      return { ok: true }
    },
  })

  const validateTool = new Autonomous.Tool({
    name: 'validateCampaignJson',
    description: 'Valide et corrige automatiquement le JSON via Zod (campaignSchema strict).',
    input: z.object({}),
    output: z.object({ ok: z.boolean() }),
    handler: async () => {
      validateCampaignJson(ctx)
      return { ok: true }
    },
  })

  const returnTool = new Autonomous.Tool({
    name: 'returnCampaignPayload',
    description: 'Finalise le payload campagne validé.',
    input: z.object({}),
    output: z.object({ ok: z.boolean() }),
    handler: async () => {
      returnCampaignPayload(ctx)
      return { ok: true }
    },
  })

  return [
    parseTool,
    searchTool,
    detailsTool,
    photosTool,
    reviewsTool,
    inferTool,
    validateTool,
    returnTool,
  ]
}
