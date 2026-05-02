#!/usr/bin/env node
/**
 * Rappel des étapes « Botpress live strict » — le détail est dans
 * docs/08-developpement-et-tests.md (section du même nom).
 */
console.log(`
Botpress live strict — rappel

1. Lire docs/08-developpement-et-tests.md (section « Botpress live strict »).
2. Copier services/botpress-agent/.env.example vers WebsiteGenerator/.env (ou services/botpress-agent/.env), puis BP_TOKEN ou ADK_TOKEN, ADK_BOT_ID (voir docs/07-configuration-et-env.md).
3. BOTPRESS_BRIDGE_URL=http://127.0.0.1:8799
4. NE PAS définir WEBSITE_GEN_AGENT_SKIP_LLM pour activer adk.execute si souhaité.
5. WEBSITE_GEN_REQUIRE_COGNITIVE_VISION=1 et WEBSITE_GEN_REQUIRE_COGNITIVE_HTML=1 pour refuser les fallbacks.
6. GET http://127.0.0.1:8799/health?sdk=1 pour confirmer credentialsConfigured.
7. POST /api/generate-website puis inspecter generationMeta dans la réponse JSON.
8. Optionnel : WEBSITE_GEN_BOTPRESS_SDK_STRICT=1 pour interdire le fallback si adk.execute échoue.
`)
