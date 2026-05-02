# Vue d’ensemble du projet

## Objectif produit

**WebsiteGenerator** produit une **landing page premium** sous forme d’un **fichier HTML unique** (`index.html`) avec :

- **Tailwind CSS** via CDN.
- Animations au scroll (**IntersectionObserver**, classes `.reveal` / `.is-visible`).
- Sections structurées (navbar, hero, bénéfices, galerie, témoignages, CTA, etc.).
- **Copie ou téléchargement** des assets (logo, hero, galerie) vers un dossier projet.
- **Rapport de qualité** (scores design / contenu / responsive, erreurs, correctifs).

L’utilisateur (ou la page démo) envoie un **JSON** décrivant l’entreprise, le contenu et les chemins ou URL d’assets. Le système renvoie un **`projectId`**, des URLs de **preview** et de **téléchargement ZIP**, et le détail du rapport qualité.

## Deux modes de génération

1. **Workflow legacy (TypeScript)**  
   Implémenté dans `@website-generator/adk` : `generateWebsiteWorkflow`.  
   Orchestration **déterministe** dans le processus qui exécute l’API (ou les tests).

2. **Agent Botpress ADK (optionnel)**  
   Quand `BOTPRESS_BRIDGE_URL` pointe vers le **bridge**, l’API délègue la génération au service `botpress-agent`, qui utilise :
   - `adk.execute` en mode **worker** (sans conversation chat),
   - des **`Autonomous.Tool`** (préparation assets, analyse vision, plan design, HTML, validation, sauvegarde),
   - et éventuellement **Cognitive** (LLM multimodal / génération JSON).

Les deux modes écrivent dans le **même répertoire** `generated-sites/{projectId}/` pour que preview et ZIP restent identiques.

## Glossaire

| Terme | Signification |
|--------|----------------|
| **ADK** | *Agent Development Kit* : façon Botpress de structurer config, primitives (workflows, conversations) et runtime. |
| **Runtime Botpress** | Paquet `@botpress/runtime` : `adk`, `Autonomous`, `defineConfig`, client, etc. |
| **Bridge** | Serveur Express **local** (`127.0.0.1`), port par défaut `8799`, qui expose `POST /internal/run-generate-website`. |
| **Workflow ADK** (package `adk`) | Ici : **orchestration TypeScript** nommée « workflow », distincte du workflow ADK Botpress dans l’IDE. |
| **Tool** | Primitive **Autonomous.Tool** (basée sur **LLMz** `Tool`) : schéma entrée/sortie + handler appelé par l’agent. |
| **Cognitive** | Couche `@botpress/cognitive` pour appeler des modèles (texte, JSON, multimodal) via le client Botpress. |

## Parcours typique

1. `POST /api/generate-website` avec le JSON métier.
2. Validation (**Zod**), normalisation du contenu.
3. Soit appel **in-process** au workflow legacy, soit **HTTP** vers le bridge agent.
4. Écriture des fichiers sous `generated-sites/{projectId}/`.
5. Le client ouvre `GET /preview/:projectId` ou télécharge `GET /download/:projectId`.

## Livrables sur disque

Pour chaque `projectId` :

- `index.html` — page finale.
- `content.json` — input et métadonnées (en mode agent : vision, plan design).
- `assets.json` — chemins relatifs des fichiers copiés.
- `quality-report.json` — scores, checks, corrections, champs vision optionnels.
- `README.md` — rappel des fichiers et lien preview.

## Périmètre non couvert par le code de base

- Hébergement long terme des sites générés.
- Authentification utilisateur sur l’API.
- Streaming de la génération (évolutif : endpoint statut ou SSE).
