# Architecture

## Vue logique

```mermaid
flowchart LR
  subgraph client [Client]
    Browser[Navigateur / script]
  end
  subgraph api [Express API]
    Routes[Routes generate preview download]
    WFClient[workflowClient]
  end
  subgraph modes [Modes de génération]
    Legacy[generateWebsiteWorkflow ADK package]
    Bridge[HTTP Bridge botpress-agent]
    Agent[adk.execute + Tools]
  end
  subgraph disk [Stockage]
    Gen[generated-sites/projectId]
  end
  Browser --> Routes
  Routes --> WFClient
  WFClient -->|BOTPRESS_BRIDGE_URL vide| Legacy
  WFClient -->|BOTPRESS_BRIDGE_URL défini| Bridge
  Bridge --> Agent
  Legacy --> Gen
  Agent --> Gen
  Routes --> Gen
```

## Principe de séparation

- **Express** reste la **façade HTTP** publique : pas de logique métier de composition HTML dans les routes au-delà de l’appel au workflow ou au bridge.
- La **persistance** est toujours le dossier **`GENERATED_SITES_ROOT`** partagé entre l’API et le bridge en développement local.

## Flux sans bridge (legacy)

1. La route `generate` appelle `runGenerateWebsiteWorkflow`.
2. `workflowClient` n’a pas d’URL de bridge → `generateWebsiteWorkflow` dans `@website-generator/adk`.
3. Le workflow : parse Zod → normalisation → copie assets → génération HTML déterministe → validation / auto-fix → `saveProject`.

Avantages : simple, prévisible, **aucune clé LLM** requise.

## Flux avec bridge (agent)

1. `workflowClient` envoie `POST /internal/run-generate-website` avec `{ input: … }` validé.
2. Le bridge charge l’agent (`runWebsiteAgent`) :
   - tente **`adk.execute`** avec une consigne stricte + **exit** `website_ready` ;
   - sinon (ou si `WEBSITE_GEN_AGENT_SKIP_LLM=1`) enchaîne les **tools** dans l’ordre sans LLM orchestrateur.
3. Les tools réutilisent les mêmes primitives que le package `adk` (validation, `saveProject`, etc.).

## Diagramme détaillé agent (tools)

```mermaid
flowchart TD
  T1[prepare_assets]
  T2[vision_analyze_brand]
  T3[design_landing_plan]
  T4[generate_landing_html]
  T5[validate_and_fix_html]
  T6[save_project_files]
  T1 --> T2 --> T3 --> T4 --> T5 --> T6
```

## Fichiers et responsabilités (rappel)

| Composant | Rôle principal |
|-----------|----------------|
| `services/api/src/server.ts` | Montage Express, static, preview assets. |
| `services/api/src/botpress/workflowClient.ts` | Choix legacy vs fetch bridge. |
| `services/adk/src/workflows/generateWebsite.ts` | Pipeline legacy TS. |
| `services/botpress-agent/src/runWebsiteAgent.ts` | `adk.execute` + fallback séquentiel. |
| `services/botpress-agent/src/tools/createWebsiteTools.ts` | Définition des tools. |
| `services/botpress-agent/src/http/server.ts` | Bridge HTTP, **`GET /health?sdk=1`**. |
| `services/botpress-agent/src/loadBotpressEnv.ts` | **`.env`** avant **`client`** Botpress. |

Référence **SDK / schémas** : [11-botpress-sdk-schemas-et-integration.md](11-botpress-sdk-schemas-et-integration.md).

## Erreurs et résilience

- **Bridge injoignable** avec `BOTPRESS_BRIDGE_URL` défini → réponse **503** et message `BRIDGE_UNAVAILABLE` (pas de fallback silencieux vers le legacy dans ce cas, pour éviter les incohérences de déploiement).
- **Sans** `BOTPRESS_BRIDGE_URL`, l’API ne dépend pas du bridge.
