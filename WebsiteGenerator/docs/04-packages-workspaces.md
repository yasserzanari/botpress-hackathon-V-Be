# Workspaces npm et structure des dossiers

Le dépôt sous `WebsiteGenerator/` est un **monorepo npm workspaces** (`"workspaces": ["services/*"]`).

## Arborescence utile

```
WebsiteGenerator/
├── package.json              # scripts racine (dev, build, test:smoke)
├── README.md                 # guide court
├── docs/                     # cette documentation
├── generated-sites/          # sortie des générations (créé à l’usage)
├── sample-assets/            # images de démo pour tests locaux
└── services/
    ├── adk/                  # @website-generator/adk
    ├── api/                  # @website-generator/api
    └── botpress-agent/       # @website-generator/botpress-agent
```

## `@website-generator/adk`

- **Rôle** : bibliothèque **cœur** (schémas, actions, workflow legacy).
- **Entrées notables** :
  - `WebsiteInputSchema` — contrat JSON utilisateur.
  - `generateWebsiteWorkflow` — pipeline TS complet sans agent.
  - `generateWebsiteHtml`, `validateHtmlQuality`, `autoFixHtml`.
  - `copyAssetsToProject`, `rewriteHtmlAssetPaths`, `saveProject`.
  - `QualityReportSchema` — rapport de qualité typé.
- **Build** : `tsc` → `dist/`.
- **Dépendances** : `zod`, `cheerio`, `nanoid` (pas de Botpress obligatoire).

## `@website-generator/api`

- **Rôle** : **serveur Express** public.
- **Points d’entrée** : `src/server.ts`, routes `routes/*.ts`.
- **`src/botpress/workflowClient.ts`** : choisit legacy ou HTTP vers le bridge (ne nomme pas forcément Botpress dans le dossier ; historique hackathon).
- **`src/env.ts`** : variables d’environnement typées avec Zod.
- **Dépendances** : `@website-generator/adk`, `express`, `archiver`, etc.
- **Tests** : `src/test/smoke.ts` (supertest + app montée en mémoire).

## `@website-generator/botpress-agent`

- **Rôle** : **agent ADK** + **bridge HTTP** interne.
- **Fichiers clés** :
  - `agent.config.ts` — **`defineConfig`** (modèles default, **`dependencies.integrations`** minimal pour le schéma ADK).
  - `.env.example` — modèle **`BP_TOKEN` / `ADK_BOT_ID`** pour client Cloud.
  - `src/loadBotpressEnv.ts` — **`dotenv`** avant **`@botpress/runtime`** (voir [Configuration](07-configuration-et-env.md)).
  - `src/http/server.ts` — Express, **`GET /health`** (option **`?sdk=1`**), **`POST /internal/run-generate-website`**.
  - `src/runWebsiteAgent.ts` — **`adk.execute`**, **`WEBSITE_GEN_BOTPRESS_SDK_STRICT`**, fallback tools séquentiels.
  - `src/tools/createWebsiteTools.ts` — **`Autonomous.Tool`**, **`Cognitive`**, schémas **`z`** (`VisionSchema`, **`VisionJsonSchema`**).
  - `src/agentCtx.ts` — **`WebsiteAgentCtx`**, **`VisionBrandReport`**.
- **Build** :
  - TypeScript vers `dist/src/...`.
  - **esbuild** → **`dist/bundle/server.cjs`** (entrée **`npm run dev`** bridge : **`node dist/bundle/server.cjs`** après **`npm run build`**).
- **Dépendances** : `@botpress/runtime`, `@botpress/sdk`, `@website-generator/adk`, `express`, `dotenv`, `zod`, `nanoid`, `cheerio`.

Guide SDK / schémas : [11-botpress-sdk-schemas-et-integration.md](11-botpress-sdk-schemas-et-integration.md).

## Dépendances inter-packages

```mermaid
flowchart LR
  api[@website-generator/api]
  adk[@website-generator/adk]
  agent[@website-generator/botpress-agent]
  api --> adk
  agent --> adk
  agent --> runtime[@botpress/runtime]
```

L’API **ne dépend pas** de `botpress-agent` en compilation : le lien est **runtime** via `BOTPRESS_BRIDGE_URL` et `fetch`.

## Scripts racine (`WebsiteGenerator/package.json`)

| Script | Effet |
|--------|--------|
| `npm run dev` | Build `adk` puis **concurrently** API + bridge (dev). |
| `npm run dev:api` | API seule (+ build adk). |
| `npm run dev:bridge` | Bridge (**build puis** **`node dist/bundle/server.cjs`** du workspace agent). |
| `npm run build` | `build` dans **tous** les workspaces. |
| `npm run test:smoke` | Build `adk` + `botpress-agent` + exécution smoke API. |
