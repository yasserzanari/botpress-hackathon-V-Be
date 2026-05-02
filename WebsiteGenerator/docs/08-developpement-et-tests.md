# Développement, build et tests

## Prérequis

- **Node.js** compatible avec les `engines` des paquets Botpress (idéalement **≥ 22** comme indiqué sur `@botpress/runtime`, à vérifier sur votre environnement).
- **npm** (workspaces).

Installation à la racine `WebsiteGenerator/` :

```bash
npm install
```

## Développement local

### API + bridge en parallèle

```bash
npm run dev
```

Séquence : build du package **`adk`**, puis **concurrently** :

- `npm run dev -w @website-generator/api`
- `npm run dev -w @website-generator/botpress-agent`

Pour que l’API utilise le bridge, exportez par exemple :

```bash
set BOTPRESS_BRIDGE_URL=http://127.0.0.1:8799
```

(sous Unix : `export BOTPRESS_BRIDGE_URL=...`)

### Un seul service

```bash
npm run dev:api
# ou
npm run dev:bridge
```

Le bridge en **`npm run dev`** utilise le **bundle CJS** (`node dist/bundle/server.cjs`) : charger `@botpress/runtime` avec **`tsx`** + Node seul échoue sous Windows à cause des sous-modules ESM Botpress ; le script racine **`dev`** rebuild `botpress-agent` avant **`concurrently`**.

## Build complet

```bash
npm run build
```

Construit tous les workspaces (`-ws`).

### Spécificité `botpress-agent`

Le script **`build`** du workspace exécute :

1. **`tsc -p tsconfig.json`** — compilation TypeScript vers `dist/src/...`.
2. **`esbuild ... --format=cjs --outfile=dist/bundle/server.cjs`** — bundle exécutable avec Node.

La commande **`start`** du package agent lance :

```bash
node dist/bundle/server.cjs
```

En développement quotidien sur le bridge, **`npm run dev`** (tsx) suffit souvent ; le bundle est surtout pour **CI**, **smoke** et déploiements où `tsx` n’est pas souhaité.

## Vérification Botpress (SDK + Runtime)

À la racine :

```bash
npm run verify:botpress
```

Contrôle les **imports `@botpress/sdk`** dans le code agent et affiche les versions **`@botpress/sdk`** / **`@botpress/runtime`**. Ne charge pas le runtime complet sous Node nu (voir bundle § Build).

## Tests smoke

À la racine :

```bash
npm run test:smoke
```

Enchaîne :

- build **`adk`** ;
- build **`botpress-agent`** (dont esbuild) ;
- **`tsx src/test/smoke.ts`** dans `api`.

### Matrice complète (recommandée avant démo / CI locale)

À la racine `WebsiteGenerator/` :

```bash
npm run test:smoke:matrix
```

Enchaîne **`verify:botpress`**, **`build`** sur tous les workspaces, puis **deux smokes** : d’abord **sans** `SMOKE_USE_BRIDGE`, puis **avec** bridge (sans dépendre de variables résiduelles dans le shell).

### Variantes

- **Sans bridge** : ne pas définir `SMOKE_USE_BRIDGE` ; le workflow legacy s’exécute dans le processus de test.
- **Avec bridge** :

```bash
set SMOKE_USE_BRIDGE=1
npm run test:smoke
```

Le test spawn `node …/dist/bundle/server.cjs`, attend **`/health`**, puis monte Express en mémoire avec **`BOTPRESS_BRIDGE_URL`** et **`WEBSITE_GEN_AGENT_SKIP_LLM`** par défaut.

- **`SMOKE_MIN_DESIGN_SCORE`** (défaut **`75`**) : seuil minimal pour **`qualityReport.designScore`** (ajustable si payload distant plus strict).
- **`SMOKE_MIN_CONTENT_SCORE`** (défaut **`70`**) : seuil pour **`contentScore`**.
- Le rapport est aussi validé avec **`QualityReportSchema`** (cohérence **`projectId`** avec la réponse HTTP).

### Scénario manuel « Botpress live strict » (hors CI)

Objectif : valider Cognitive + métadonnées sans fallback, en regardant **`generationMeta`** dans la réponse **`POST /api/generate-website`**.

À la racine `WebsiteGenerator/` :

```bash
npm run build
set BOTPRESS_BRIDGE_URL=http://127.0.0.1:8799
set WEBSITE_GEN_AGENT_SKIP_LLM=
set WEBSITE_GEN_REQUIRE_COGNITIVE_VISION=1
set WEBSITE_GEN_REQUIRE_COGNITIVE_HTML=1
```

(sous Unix : `export …` ; laisser **`WEBSITE_GEN_AGENT_SKIP_LLM`** **non défini** ou vide pour tenter **`adk.execute`**.)

Configurer aussi **`BP_TOKEN`** (ou **`ADK_TOKEN`**), **`ADK_BOT_ID`**, et éventuellement **`ADK_API_URL`** selon [Configuration — client Cloud](07-configuration-et-env.md).

1. Terminal A : `npm run dev:bridge` (ou `npm run dev` avec l’API).
2. Terminal B : `npm run dev:api` si besoin.
3. Envoyer un **`POST /api/generate-website`** avec un payload valide (assets locaux ou URLs comme le smoke distant).
4. Vérifier dans le JSON : **`generationMeta.cognitiveVisionOk`**, **`cognitiveHtmlOk`**, **`visionSource`** = `cognitive_vision`, **`htmlMode`** = `cognitive_html` si tout a réussi.

Raccourci d’affichage des étapes (sans lancer les services) :

```bash
npm run test:manual:botpress-live
```

### Ce que vérifie le smoke

- Réponse **200** sur generate avec `projectId`, URLs, `files`, `qualityReport`.
- Preview contient la chaîne **`IntersectionObserver`** (animations).
- Download renvoie un **`Content-Type`** ZIP.

## Qualité du HTML

Les checks sont centralisés dans **`validateHtmlQuality`** (`adk`) :

- sections attendues (`data-section`),
- images et attributs,
- responsive (classes Tailwind type `sm:` / `md:`),
- absence de **lorem ipsum** grossier,
- animations,
- présence de **CTA** (`data-cta`).

Les scores agrégés apparaissent dans **`quality-report.json`** et dans la réponse JSON de l’API.

## Dépannage rapide

| Symptôme | Piste |
|----------|--------|
| **503 BRIDGE_UNAVAILABLE** | Bridge arrêté, mauvais port, firewall local, ou timeout trop court. |
| Preview **404** | Mauvais `GENERATED_SITES_ROOT` ou `projectId`. |
| Agent toujours en **fallback vision** | Cognitive injoignable ou erreur réseau ; comportement prévu (`heuristic_fallback`). |
| Erreur ESM **`@botpress/zai`** si vous lancez du JS non bundlé | Utiliser **`npm run build`** puis **`node dist/bundle/server.cjs`** pour le bridge. |

## Contribution (convention)

- Réutiliser les exports **`@website-generator/adk`** pour toute logique HTML / fichiers partagée entre legacy et agent.
- Documenter les nouvelles variables d’environnement dans **`docs/07-configuration-et-env.md`** et éventuellement dans **`README.md`** racine si utilisateur final.
