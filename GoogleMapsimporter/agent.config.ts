import { defineConfig } from '@botpress/runtime'

/**
 * Agent ADK minimal pour le workflow Google Maps Importer (exécution locale / bridge HTTP).
 */
export default defineConfig({
  name: 'google-maps-importer-agent',
  description:
    'Importe une fiche Google Maps (Places API), analyse avis et métadonnées, produit un JSON campagne validé.',
  defaultModels: {
    autonomous:
      (typeof process !== 'undefined' && process.env.GMAPS_IMPORTER_AUTONOMOUS_MODEL) ||
      'openai:gpt-4o-mini-2024-07-18',
    zai:
      (typeof process !== 'undefined' && process.env.GMAPS_IMPORTER_ZAI_MODEL) ||
      'openai:gpt-4o-mini-2024-07-18',
  },
  dependencies: { integrations: {} },
} as Parameters<typeof defineConfig>[0])
