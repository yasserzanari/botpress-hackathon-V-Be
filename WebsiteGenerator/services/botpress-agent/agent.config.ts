import { defineConfig } from '@botpress/runtime'

/**
 * Configuration ADK pour `adk.execute()` (agent worker hors conversation).
 * Les modèles peuvent être surchargés via les variables d'environnement.
 */
export default defineConfig({
  name: 'website-generator-agent',
  description: 'Agent Botpress ADK qui conçoit une landing page à partir du JSON business/content/assets.',
  defaultModels: {
    autonomous:
      (typeof process !== 'undefined' && process.env.WEBSITE_GEN_AUTONOMOUS_MODEL) ||
      'openai:gpt-4o-mini-2024-07-18',
    zai:
      (typeof process !== 'undefined' && process.env.WEBSITE_GEN_ZAI_MODEL) ||
      'openai:gpt-4o-mini-2024-07-18',
  },
  /** Requis par le schéma ADK ; le bridge HTTP n’installe pas d’intégrations dans ce hackathon. */
  dependencies: { integrations: {} },
} as Parameters<typeof defineConfig>[0])
