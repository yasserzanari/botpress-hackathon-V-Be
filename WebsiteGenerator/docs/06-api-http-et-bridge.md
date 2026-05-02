# API HTTP et bridge interne

## Endpoints Express (service `api`)

### `POST /api/generate-website`

- **Corps** : JSON conforme à `WebsiteInputSchema` (voir package `adk` : business, content, assets).
- **Réponse 200** (succès) :

```json
{
  "success": true,
  "projectId": "proj_…",
  "previewUrl": "/preview/proj_…",
  "downloadUrl": "/download/proj_…",
  "files": ["index.html", "content.json", "assets.json", "README.md", "quality-report.json"],
  "qualityReport": { … },
  "generationMeta": {
    "orchestrator": "legacy_workflow",
    "htmlMode": "deterministic_template",
    "visionSource": "none",
    "cognitiveVisionOk": false,
    "themeTokensApplied": true
  }
}
```

Le champ **`generationMeta`** est **optionnel** (présent sur le workflow legacy et sur le bridge quand la génération le remplit). Il documente orchestrateur réel, source vision, mode HTML Cognitive vs template et drapeaux stricts (voir `GenerationMetaSchema` dans `@website-generator/adk`).

- **Erreurs** :
  - **400** : souvent erreur Zod / validation (message renvoyé).
  - **500** : erreur interne générique.
  - **503** : préfixe **`BRIDGE_UNAVAILABLE`** quand `BOTPRESS_BRIDGE_URL` est défini mais le bridge ne répond pas, timeoute, ou renvoie un corps invalide.

### `GET /preview/:projectId`

- Lit `generated-sites/{projectId}/index.html`.
- **404** si absent.

### `GET /download/:projectId`

- Stream **ZIP** contenant les fichiers standards + dossier **`assets/`** s’il existe.
- En-tête `Content-Type: application/zip`.

### Routes utilitaires

- **`GET /`** : page démo HTML.
- **`GET /preview/:projectId/assets/:file`** : sert un fichier du dossier assets du projet (chemins relatifs dans le HTML).

### Static

- Certains préfixes (`/generated`, `/preview-assets`) peuvent être montés pour faciliter le debug selon `server.ts`.

## Bridge Botpress (`botpress-agent`)

Écoute **`127.0.0.1`** uniquement (réduction surface d’attaque en local).

### `GET /health`

Réponse JSON du type :

```json
{ "ok": true, "service": "botpress-agent-bridge" }
```

**`GET /health?sdk=1`** ajoute **`botpressSdk`** (`credentialsConfigured`, `skipLlm`, `apiUrl`, `sdkStrict`) pour vérifier que le bridge voit bien **`BP_TOKEN`/`ADK_TOKEN`** et **`ADK_BOT_ID`** avant une démo Cognitive.

Utilisé par les **tests smoke** pour attendre le démarrage du sous-processus.

### `POST /internal/run-generate-website`

- **Corps** : `{ "input": <WebsiteInput conforme Zod> }`.
- **Réponse 200** : objet **`GenerateWebsiteResult`** (`success`, `projectId`, `files`, `qualityReport`, `generationMeta` optionnel).
- **Réponse 500** : `{ "success": false, "error": "…" }` en cas d’exception non gérée côté agent.

Le bridge **ne valide pas** à nouveau tout le schéma si l’API a déjà envoyé un input validé ; les tools refont un **`WebsiteInputSchema.parse`** sur `ctx.rawInput` pour cohérence.

Côté API, après réponse **200** du bridge, **`workflowClient`** reapplique **`QualityReportSchema`** sur **`qualityReport`** et vérifie la cohérence **`qualityReport.projectId === projectId`** avant de renvoyer le résultat au client HTTP.

## Client HTTP côté API (`workflowClient.ts`)

1. Si **`BOTPRESS_BRIDGE_URL`** est absent ou vide → **`generateWebsiteWorkflow`** (même répertoire racine que l’API).
2. Sinon → **`fetch`** vers  
   `{BOTPRESS_BRIDGE_URL sans slash final}/internal/run-generate-website`  
   avec **`AbortSignal`** selon **`BOTPRESS_BRIDGE_TIMEOUT_MS`**.
3. Contrôle du JSON : présence de `success`, `projectId`, `qualityReport`, `files`.

Les erreurs réseau typiques (`ECONNREFUSED`, `fetch failed`, abort) sont **normalisées** en message **`BRIDGE_UNAVAILABLE: …`** pour que la route puisse répondre **503**.

## Cohérence des chemins disque

Pour que preview et ZIP fonctionnent après un appel bridge :

- **`GENERATED_SITES_ROOT`** du bridge doit être **identique** à celui de l’API (ou le même dossier monté).

En développement, les deux processus lisent souvent `WebsiteGenerator/generated-sites`.
