# Agent, tools et flux d’exécution

## Contexte partagé (`WebsiteAgentCtx`)

Les tools ne sont pas « stateless » au sens produit : ils mutent un objet **`WebsiteAgentCtx`** entre appels :

- entrée brute, **`projectId`**, racine **`generatedSitesRoot`** ;
- **`normalized`** ( **`WebsiteInputSchema`** + **`normalizeInput`** ) ;
- **`copiedAssets`**, **`rewriteMap`** ;
- **`visionReport`** (**`VisionBrandReport`** : Cognitive ou heuristique ; couleurs hex + **`tailwindMood`** optionnels) ;
- **`designPlanSummary`** (JSON texte pour le prompt HTML) ;
- **`htmlDraft`**, **`htmlFromCognitive`** ;
- **`themeTokens`**, **`themeTokensApplied`** ;
- **`cognitiveVisionAttempted`**, **`cognitiveVisionOk`**, **`cognitiveHtmlAttempted`**, **`cognitiveHtmlOk`** (pour **`generationMeta`**) ;
- **`fixesApplied`**, **`lastValidation`**, **`qualityReport`**.

Cela garantit que **`save_project_files`** dispose de tout ce qui a été produit en amont.

Pour les schémas **`z`** Botpress (**tools / exit**) vs **`zod`** métier, voir [11-botpress-sdk-schemas-et-integration.md](11-botpress-sdk-schemas-et-integration.md).

## Liste des tools (ordre nominal)

### 1. `prepare_assets`

- Parse **`WebsiteInputSchema`**, **`normalizeInput`**.
- Génère un **`projectId`** (`proj_` + nanoid).
- Crée `generated-sites/{projectId}/assets`.
- **`copyAssetsToProject`** (fichiers locaux ou URLs distantes selon implémentation ADK).

### 2. `vision_analyze_brand`

- Résout les chemins absolus des images (logo, hero, quelques images galerie).
- Tente **`Cognitive.generateContent`** en **multipart** (texte + images en data URL, taille plafonnée), puis validation **`VisionJsonSchema`** (**`z`** depuis **`@botpress/sdk`**).
- Sortie tool (**`VisionSchema`**) alignée sur **`VisionBrandReport`** : mood, style, palette, typo, layouts, brief, **`tailwindMood`** et hex **`#RRGGBB`** optionnels, source **`cognitive_vision`** ou **`heuristic_fallback`**.
- **`WEBSITE_GEN_REQUIRE_COGNITIVE_VISION`** : pas de **`heuristic_fallback`** si Cognitive échoue ou JSON invalide.
- Calcule ensuite **`themeTokens`** (**`resolveThemeTokens`**) pour les étapes suivantes.

### 3. `design_landing_plan`

- Construit un **résumé JSON** (rythme vertical, surfaces, accents issus de la vision, angle hero tronqué).
- Alimente le prompt de génération HTML pour homogénéité **tokens / layout**.

### 4. `generate_landing_html`

- **`enhanceContent`** sur l’input normalisé.
- Prompt large + contraintes (Tailwind CDN, sections **`data-section`**, CTA **`data-cta`**, animations, pas de lorem).
- Ordre de préférence :
  1. Réponse Cognitive JSON **`{ "html": "..." }`** ;
  2. Sinon **`generateWebsiteHtml`** du package **`adk`** avec les **`themeTokens`** du contexte.
- **`WEBSITE_GEN_REQUIRE_COGNITIVE_HTML`** : pas de repli template si Cognitive HTML invalide.
- Réécriture des chemins avec **`rewriteHtmlAssetPaths`** puis **`applyThemeTokensToHtml`** (CSS vars **`--wg-*`**).

### 5. `validate_and_fix_html`

- **`validateHtmlQuality`** puis boucles **`autoFixHtml`** jusqu’à **`MAX_FIX_ITERATIONS`** ou plus d’erreurs.
- Construit **`qualityReport`** avec **`QualityReportSchema`** (inclut `visionSummary` / `visionSource` si disponibles).

### 6. `save_project_files`

- **`saveProject`** avec **`contentPayload`** enrichi :
  - `input`, `visionReport`, `designPlanSummary`, `agentPipeline`, `htmlMode`.

## Orchestration LLM : `adk.execute`

Paramètres principaux utilisés :

- **`instructions`** : ordre strict des tools + consigne de terminer par l’**exit** `website_ready` avec `projectId` et `files`.
- **`tools`** : tableau renvoyé par `createWebsiteTools(ctx)`.
- **`exits`** : au minimum **`website_ready`** avec schéma Zod `{ projectId, files }`.
- **`iterations`** : plafond (env `WEBSITE_GEN_AGENT_ITERATIONS`, défaut élevé pour laisser le modèle enchaîner).
- **`client`** : injecté pour que le runtime puisse résoudre les appels LLM (cast nécessaire côté typings selon versions).

Si l’exécution réussit **et** que le résultat correspond à **`website_ready`** avec cohérence des données déjà présentes dans `ctx`, la fonction retourne immédiatement le **`GenerateWebsiteResult`**.

## Fallback sans orchestrateur LLM

Cas :

- Variable **`WEBSITE_GEN_AGENT_SKIP_LLM`** à `1` ou `true` (CI / smoke sans clés).
- **Exception** pendant **`adk.execute`** (sauf si **`WEBSITE_GEN_BOTPRESS_SDK_STRICT`** est actif : l’erreur est remontée, pas de fallback).
- Résultat d’**`adk.execute`** qui ne termine pas proprement sur **`website_ready`** (idem : avec **`WEBSITE_GEN_BOTPRESS_SDK_STRICT`**, erreur au lieu du fallback séquentiel).

Sinon **`runToolsSequentially`** appelle chaque tool via **`tool.execute({}, { callId })`** dans l’ordre — déterministe et adapté aux **smoke tests**.

## Exit `website_ready`

L’exit sert de **contrat** entre le sandbox LLM et le code hôte : le modèle doit « sortir » par cette voie avec les champs attendus.  
En pratique, le fallback séquentiel **ne passe pas** par cet exit : seul l’état `ctx` + `qualityReport` comptent après le dernier tool.
