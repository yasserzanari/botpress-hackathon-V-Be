# Stack technique et système Botpress

Ce document explique **quel système** le projet utilise et **comment les pièces s’emboîtent**, au-delà des noms de paquets.

## 1. Couche présentation et API : Node.js + Express

- **Node.js** exécute le serveur HTTP.
- **Express 5** expose :
  - la page démo `/`,
  - `POST /api/generate-website`,
  - `GET /preview/:projectId`,
  - `GET /download/:projectId`,
  - le service statique utile aux chemins d’assets dans le HTML.

Rôle : **I/O réseau**, **validation amont** (le corps est surtout validé dans le workflow / agent), **fichiers** (lecture HTML, création ZIP avec `archiver`).

## 2. Logique métier partagée : `@website-generator/adk`

Package **sans** Botpress obligatoire pour tourner : Zod, Cheerio (où utilisé), génération HTML, contrôle qualité, copie d’assets, écriture projet.

C’est la **bibliothèque de référence** pour « comment on fabrique une landing » de façon reproductible.

## 3. `@botpress/sdk` et schémas `z`

Le SDK officiel est une dépendance **explicite** du workspace `@website-generator/botpress-agent` (voir **`package.json`**). **`@botpress/runtime`** peut embarquer une version **`z`** transitive ; deux copies peuvent coexister sans impact tant que les schémas des tools utilisent bien **`z`** depuis **`@botpress/sdk`**.

Dans ce dépôt :

- **`import { z } from '@botpress/sdk'`** sert aux **`input`/`output`** des **`Autonomous.Tool`**, au schéma de l’**`Autonomous.Exit`**, et à **`VisionJsonSchema`** (réponse Cognitive vision).
- Les schémas métier (**`WebsiteInputSchema`**, **`QualityReportSchema`**, tokens, **`generationMeta`**) sont en **`zod`** dans **`@website-generator/adk`** — voir [Botpress SDK : schémas et intégration](11-botpress-sdk-schemas-et-integration.md).

Commande de contrôle après `npm install` :

```bash
npm run verify:botpress
```

Elle vérifie la présence d’imports **`@botpress/sdk`** dans les sources agent et affiche les versions **`@botpress/sdk`** / **`@botpress/runtime`** sans charger le runtime Node nu (qui peut échouer à cause des sous-modules ESM Botpress ; le **bundle bridge** corrige ce point).

## 4. Botpress Runtime et ADK

### `@botpress/runtime`

Bibliothèque officielle **légère** pour agents basés ADK. Elle expose notamment :

- **`defineConfig`** — configuration nom, modèles par défaut, dépendances (schéma ADK).
- **`adk`** — objet avec **`adk.execute(props)`** pour lancer une exécution **hors conversation** (script, tâche de fond).
- **`Autonomous`** — espace de noms pour **`Autonomous.Tool`**, **`Autonomous.Exit`**, types liés au mode worker / chat.
- **`client`** — client Botpress utilisé avec **Cognitive** et le moteur d’exécution.
- Réexport de **`z`** (schémas) et **`Cognitive`** — dans notre code agent, **`z`** provient toutefois du SDK (voir §3).

### Mode worker vs chat

**LLMz** (moteur sous-jacent des exécutions `execute`) distingue :

- **Worker** : pas de transcript de chat ; l’agent boucle jusqu’à un **Exit** ou épuisement du nombre d’itérations.
- **Chat** : contexte conversationnel ; non utilisé pour ce bridge.

Ici : **pas de `chat` dans les props** → comportement **worker**.

### Relation ADK ↔ LLMz

Les **Tool** et **Exit** utilisés sont ceux du paquet **`llmz`** (souvent installé transitivement via `@botpress/runtime`).  
`adk.execute` est typé côté runtime pour accepter les mêmes props que le `execute` LLMz (avec quelques adaptations), ce qui permet d’**orchestrer par LLM** un enchaînement d’appels d’outils en **TypeScript sandbox**.

## 5. Cognitive (`@botpress/cognitive`)

Wrapper autour des capacités LLM **côté Botpress** :

- **`generateContent`** avec messages texte ou **multipart** (texte + images en `data:` URL ou URL).
- Modèles référencés par chaînes du type `openai:gpt-4o-2024-11-20`.

Dans ce projet :

- **Vision / brand** : après **`prepare_assets`**, analyse multimodale avec **`responseFormat: 'json_object'`**, puis validation **`VisionJsonSchema`** (couleurs **`#RRGGBB`** optionnelles, **`tailwindMood`**). Si Cognitive renvoie **`null`** ou JSON invalide : **`heuristic_fallback`** **sauf** si **`WEBSITE_GEN_REQUIRE_COGNITIVE_VISION`** est activé (erreur explicite).
- **HTML** : JSON **`{ "html": "..." }`** ; si invalide : **`generateWebsiteHtml`** du package **`adk`** avec **`ThemeTokens`** **sauf** si **`WEBSITE_GEN_REQUIRE_COGNITIVE_HTML`** est activé.
- **Post-pass** : **`applyThemeTokensToHtml`** (Cheerio) sur le HTML final pour injecter les variables **`--wg-*`**.

Les appels passent par **`new Cognitive({ client })`** ; le **`client`** standalone exige **`BP_TOKEN`/`ADK_TOKEN`** et **`ADK_BOT_ID`** (voir [Configuration](07-configuration-et-env.md)). **`dotenv`** est chargé au démarrage du bridge (**`loadBotpressEnv.ts`**).

## 6. Pourquoi un bundle esbuild pour le bridge ?

Les paquets Botpress (ex. `@botpress/zai`) publient souvent du **JavaScript ESM** avec des imports **sans extension** (`"./zai"`).  
**Node.js** en import ESM strict peut alors échouer (`ERR_MODULE_NOT_FOUND`).

Le build du bridge enchaine :

1. **`tsc`** — vérification de types et émission (utile pour l’éditeur et la cohérence).
2. **`esbuild`** — **bundle CommonJS** unique `dist/bundle/server.cjs` lancé avec `node`.

Ainsi le processus **production / smoke** du bridge ne dépend pas de la résolution ESM fragile des sous-dépendances.

## 7. Résumé en une phrase

**Express** orchestre l’HTTP et le stockage fichier ; **@website-generator/adk** contient la logique de landing ; **`@botpress/sdk`** fournit les schémas **`z`** des tools/exits ; **`@botpress/runtime`** (**ADK**, **LLMz**, **Cognitive**) ajoute une **couche agent** optionnelle derrière un **mini-serveur bridge** bundlé pour Node.

## 8. Liens documentation

- Guide interne détaillé (schémas tools/exits, **`adk.execute`**, distinction **`z`** / **`zod`**) : [11-botpress-sdk-schemas-et-integration.md](11-botpress-sdk-schemas-et-integration.md).
- Documentation ADK et exécution autonome : [site officiel Botpress / ADK](https://botpress.com/docs) (rechercher *AI execution*, *Autonomous*, *ADK*).

Les versions exactes des paquets sont celles du `package.json` des workspaces (`@botpress/runtime`, `@botpress/sdk`, `@botpress/cognitive`).
