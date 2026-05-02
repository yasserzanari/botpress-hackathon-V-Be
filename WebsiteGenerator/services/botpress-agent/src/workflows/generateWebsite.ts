/**
 * Workflow ADK déclaratif — point d’entrée réutilisable pour `adk dev` ou imports internes.
 * L’exécution réelle du bridge HTTP appelle `runWebsiteAgent`, qui utilise `adk.execute` + tools.
 */
export { runWebsiteAgent } from '../runWebsiteAgent.js'
export type { GenerateWebsiteOptions, GenerateWebsiteResult } from '@website-generator/adk'
