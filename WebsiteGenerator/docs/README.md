# Documentation WebsiteGenerator

Documentation du monorepo **WebsiteGenerator** : génération de landing pages via une API Express et, en option, un **agent Botpress ADK** (tools + `adk.execute`).

## Par où commencer ?

| Document | Contenu |
|----------|---------|
| [Vue d’ensemble](01-vue-d-ensemble.md) | Objectifs du projet, glossaire, parcours utilisateur |
| [Architecture](02-architecture.md) | Schémas, flux de données, rôles des services |
| [Stack et Botpress](03-stack-et-botpress.md) | **Système technique** : Express, `@botpress/runtime`, ADK, Cognitive, LLMz, esbuild |
| [Workspaces npm](04-packages-workspaces.md) | `@website-generator/adk`, `api`, `botpress-agent` |
| [Agent, tools et pipeline](05-agent-tools-et-flux.md) | Outils Autonomous, vision, fallback déterministe |
| [API HTTP et bridge](06-api-http-et-bridge.md) | Endpoints Express, délégation au bridge, erreurs |
| [Configuration](07-configuration-et-env.md) | Variables d’environnement, client Cloud (`BP_TOKEN` / `ADK_*`), mode strict vision/HTML |
| [Développement et tests](08-developpement-et-tests.md) | Scripts npm, smoke, bundle de production |
| [Contrat JSON et sorties](09-contrat-json-et-sorties.md) | Payload métier, fichiers écrits, ZIP |
| [FAQ et évolutions](10-faq-et-evolutions.md) | Limites, Cognitive / Cloud, bundle, roadmap |
| [**Botpress SDK : schémas et intégration**](11-botpress-sdk-schemas-et-integration.md) | **`z`** SDK vs **`zod`** ADK, **`Autonomous.Tool`/`Exit`**, **`adk.execute`**, **`Cognitive`**, bootstrap `.env` |

### Hors dossier WebsiteGenerator (racine hackathon)

| Document | Contenu |
|----------|---------|
| [**Google Map Importer — doc**](../../GoogleMapsimporter/docs/README.md) | Import Google Maps → JSON **`Campaign`** ; HTTP, env, intégration avec WebsiteGenerator |

## Public cible

- **Développeurs** qui intègrent ou modifient la génération de sites.
- **Jury / reviewers** hackathon qui veulent comprendre le choix Botpress sans lire tout le code.

## Vérifier Botpress après installation

```bash
npm run verify:botpress
npm run test:smoke:matrix
```

## Convention

- Les chemins sont donnés **depuis la racine du dossier `WebsiteGenerator/`** sauf mention contraire.
- Le terme **bridge** désigne le petit serveur HTTP interne du package `botpress-agent` (pas un service cloud obligatoire).
