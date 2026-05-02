# Botpress SDK : schémas, runtime et intégration dans WebsiteGenerator

Ce document décrit **comment le projet utilise `@botpress/sdk` et `@botpress/runtime`** : schémas **`z`**, **tools Autonomous**, **exit**, **`adk.execute`**, **`client`** et **`Cognitive`**, ainsi que la distinction avec les schémas **`zod`** du package métier **`@website-generator/adk`**.

Pour les variables d’environnement et le mode strict, voir [Configuration](07-configuration-et-env.md). Pour la liste fonctionnelle des tools, voir [Agent et flux](05-agent-tools-et-flux.md).

---

## 1. Deux familles de schémas (à ne pas confondre)

| Couche | Paquet | Usage dans ce repo |
|--------|--------|---------------------|
| **Métier landing** | **`zod`** dans **`@website-generator/adk`** | `WebsiteInputSchema`, `QualityReportSchema`, `ThemeTokensSchema`, `GenerationMetaSchema`, etc. Validation du JSON utilisateur, rapports qualité, métadonnées de génération. |
| **Agent Botpress ADK** | **`import { z } from '@botpress/sdk'`** | Schémas **`input`** / **`output`** des **`Autonomous.Tool`** et schéma de l’**`Autonomous.Exit`**. Le runtime attend ces définitions pour sérialiser les appels d’outils dans le sandbox LLM. |

Les deux repos utilisent une API de schéma de style Zod ; ce n’est **pas** obligatoirement la même instance npm (`zod` vs réexport SDK). En pratique :

- Dans **`createWebsiteTools.ts`**, **`z`** vient toujours de **`@botpress/sdk`** pour les tools / exits.
- Pour valider la réponse JSON du **modèle vision**, le même fichier réutilise ce **`z`** (ex. `VisionJsonSchema`, couleurs hex optionnelles).
- **`WebsiteInputSchema.parse`** reste côté **`@website-generator/adk`** (`zod`).

---

## 2. Bootstrap avant le runtime : config ADK et `.env`

Ordre d’import réel dans **`runWebsiteAgent.ts`** et **`src/http/server.ts`** :

1. **`loadBotpressEnv`** (`src/loadBotpressEnv.ts`) — charge **`dotenv`** depuis plusieurs chemins possibles (`WebsiteGenerator/.env`, etc.) pour que **`BP_TOKEN` / `ADK_TOKEN`**, **`ADK_BOT_ID`**, **`ADK_API_URL`** soient disponibles **avant** le premier accès au **`client`**.
2. **`agent.config.ts`** (racine du package **`botpress-agent`**) — **`defineConfig`** :

```typescript
export default defineConfig({
  name: 'website-generator-agent',
  description: '…',
  defaultModels: {
    autonomous: process.env.WEBSITE_GEN_AUTONOMOUS_MODEL ?? 'openai:gpt-4o-mini-2024-07-18',
    zai: process.env.WEBSITE_GEN_ZAI_MODEL ?? 'openai:gpt-4o-mini-2024-07-18',
  },
  dependencies: { integrations: {} },
})
```

Le champ **`dependencies.integrations`** est requis par le schéma ADK même si ce hackathon n’installe pas d’intégrations Cloud dans la config.

---

## 3. Client Botpress hors conversation

Le **`client`** exporté par **`@botpress/runtime`** est un proxy qui, **hors contexte d’exécution Botpress** (`adk run`, handler cloud…), construit un **`Client`** `@botpress/client` à partir des variables d’environnement :

- **`BP_TOKEN`** ou **`ADK_TOKEN`**
- **`ADK_BOT_ID`**
- **`ADK_API_URL`** (défaut `https://api.botpress.cloud`)

Sans jeton ou sans bot ID, le premier appel qui traverse **`client`** peut lever une erreur explicite (voir typings **`runtime/client.d.ts`**).

---

## 4. Pattern `Autonomous.Tool` (schémas `z`)

Chaque tool est une instance **`new Autonomous.Tool({ … })`** avec :

| Propriété | Rôle |
|-----------|------|
| **`name`** | Identifiant stable pour les instructions LLM (`prepare_assets`, `vision_analyze_brand`, …). |
| **`description`** | Texte visible par le modèle pour savoir quand appeler l’outil. |
| **`input`** | **`z.object({ … })`** — souvent **`z.object({})`** quand tout passe par **`WebsiteAgentCtx`**. |
| **`output`** | **`z.object({ … })`** — **contrat de la valeur de retour** exposée au sandbox ; doit refléter ce que **`handler`** renvoie réellement. |
| **`handler`** | Fonction async qui lit/écrit **`ctx`** et retourne un objet conforme à **`output`**. |

Exemple simplifié (structure réelle dans **`createWebsiteTools.ts`**) :

```typescript
import { z } from '@botpress/sdk'
import { Autonomous } from '@botpress/runtime'

const prepare = new Autonomous.Tool({
  name: 'prepare_assets',
  description: '…',
  input: z.object({}),
  output: z.object({
    projectId: z.string(),
    copiedLogo: z.string().optional(),
    copiedHero: z.string().optional(),
    galleryCount: z.number(),
  }),
  handler: async () => {
    // mutations sur ctx …
    return { projectId: ctx.projectId!, galleryCount: … }
  },
})
```

### Schéma de sortie vision (`VisionSchema`)

L’outil **`vision_analyze_brand`** utilise un **`VisionSchema`** aligné sur le type **`VisionBrandReport`** : champs texte obligatoires pour l’outil, **couleurs hex** et **`tailwindMood`** optionnels avec **`z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional()`** où pertinent.

---

## 5. Pattern `Autonomous.Exit`

L’exit **`website_ready`** définit la **sortie nominale** de **`adk.execute`** lorsque le LLM a terminé le pipeline :

```typescript
const siteDone = new Autonomous.Exit({
  name: 'website_ready',
  description: '…',
  schema: z.object({
    projectId: z.string(),
    files: z.array(z.string()),
  }),
})
```

Le code hôte (**`runWebsiteAgent.ts`**) vérifie **`result.is(siteDone)`** et la cohérence avec **`ctx.projectId`** / **`ctx.qualityReport`** avant de retourner un **`GenerateWebsiteResult`**.

---

## 6. Orchestration `adk.execute`

Appel typique :

```typescript
await adk.execute({
  instructions: /* ordre des tools + consigne exit */,
  tools,
  exits: [siteDone],
  iterations: Number(process.env.WEBSITE_GEN_AGENT_ITERATIONS || 28),
  client,
})
```

- **`instructions`** : texte fixe imposant l’ordre **`prepare_assets` → … → `save_project_files`**, puis l’exit **`website_ready`** avec **`projectId`** et **`files`**.
- **`iterations`** : boucle worker LLMz jusqu’à exit ou plafond.
- **`WEBSITE_GEN_AGENT_SKIP_LLM`** : si activé, cet appel est **court-circuité** ; les tools sont enchaînés **manuellement** (`tool.execute`), sans orchestrateur LLM (adapté CI).

Comportements complémentaires :

- **`WEBSITE_GEN_BOTPRESS_SDK_STRICT`** : si **`adk.execute`** ne se termine pas correctement sur **`website_ready`** (ou lève), **pas de fallback** vers les tools séquentiels — erreur remontée au client HTTP.

---

## 7. `Cognitive` et JSON modèle (hors schéma Tool)

**`new Cognitive({ client })`** puis **`generateContent`** :

- **Vision** : messages **`multipart`** (texte + images `data:` URL), **`responseFormat: 'json_object'`**. La réponse est ensuite parsée avec **`JSON.parse`** et validée par un **`VisionJsonSchema`** local (**`z`** SDK) avant de produire un **`VisionBrandReport`** avec **`source: 'cognitive_vision'`**.
- **HTML** : prompt + **`responseFormat: 'json_object'`**, extraction de **`parsed.html`** ; validation minimale (présence de `<!doctype` ou `<html`).

Ces validations sont **internes au handler** ; elles ne remplacent pas les schémas **`input`/`output`** des **`Autonomous.Tool`**, mais réduisent les faux positifs (couleurs hex, JSON cassé).

---

## 8. Thème et post-traitement HTML

Après génération (Cognitive ou template **`generateWebsiteHtml`**), le pipeline applique **`applyThemeTokensToHtml`** (**`@website-generator/adk`**, Cheerio) pour injecter des variables CSS **`--wg-*`** et harmoniser le fond — indépendamment du schéma Botpress, mais **après** les contrats tools.

Les **`ThemeTokens`** peuvent provenir des champs hex du rapport vision ou de **`heuristicThemeFromInput`** (voir **`resolveThemeTokens`** dans **`createWebsiteTools.ts`**).

---

## 9. Observabilité : `generationMeta`

Le résultat **`GenerateWebsiteResult`** peut inclure **`generationMeta`** (**`GenerationMetaSchema`** côté ADK : orchestrateur `adk_execute` | `sequential_tools` | `legacy_workflow`, source vision, mode HTML, drapeaux stricts Cognitive, **`themeTokensApplied`**). Ce n’est pas un schéma Botpress SDK mais un **contrat REST** exposé par **`POST /api/generate-website`** lorsque le workflow ou le bridge le renseigne.

---

## 10. Fichiers de référence

| Fichier | Contenu |
|---------|---------|
| `services/botpress-agent/agent.config.ts` | **`defineConfig`** ADK |
| `services/botpress-agent/src/loadBotpressEnv.ts` | **`dotenv`** + **`standaloneBotpressCredentialsOk`** |
| `services/botpress-agent/src/runWebsiteAgent.ts` | **`adk.execute`**, exit, fallback / strict |
| `services/botpress-agent/src/tools/createWebsiteTools.ts` | **`Autonomous.Tool`**, **`Cognitive`**, schémas **`z`** vision |
| `services/botpress-agent/src/agentCtx.ts` | **`VisionBrandReport`**, **`WebsiteAgentCtx`** |
| `services/adk/src/schemas/websiteInput.ts` | **`WebsiteInputSchema`** (métier **`zod`**) |

---

## 11. Documentation externe

- Portail Botpress / ADK : [botpress.com/docs](https://botpress.com/docs) — recherche *ADK*, *Autonomous*, *execute*.
- Versions installées : **`package.json`** des workspaces **`botpress-agent`** (`@botpress/runtime`, `@botpress/sdk`).
