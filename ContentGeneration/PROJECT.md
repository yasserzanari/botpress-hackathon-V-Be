# AdForge AI (V!BE) — Fiche projet pour outils externes

Document destiné à **indexation, onboarding ou agents** : description du produit, pile technique, flux d’exécution et **fichiers pertinents** (chemins relatifs à la racine du dépôt).

---

## Qu’est-ce que c’est ?

**AdForge AI** est un **MVP hackathon** : application **full-stack** qui transforme un **brief marketing** (formulaire) en **livrables de campagne publicitaire** :

- **Recherche marché + analyses** (texte structuré via API Gemini).
- **Angles créatifs et textes ads** (headlines, primary text, CTA, etc.).
- **Images** générées (client « Nano Banana » / modèle image Gemini côté configuration).
- **Recommandations de test** (budget, audiences, métriques).
- **Résumé global** du travail effectué.
- **Prévisualisation type fil Instagram** pour certains visuels (démo UX).

Le **backend Express** expose une génération **synchrone** et une génération **SSE (Server-Sent Events)** pour afficher la progression section par section dans le **front React (Vite)**.

**Orchestration Botpress** : le code prévoit l’appel à un workflow Botpress (`generate_ad_campaign` par défaut) via variables d’environnement ; la logique métier principale de génération est implémentée dans le serveur Node (`generateAdCampaign.ts`), avec possibilité de mode **mock** si la clé Gemini n’est pas configurée.

---

## Pile technique

| Couche | Technologie |
|--------|-------------|
| Frontend | React 19, TypeScript, Vite 8 |
| Backend | Express 5, TypeScript, exécution `tsx` |
| Validation | Zod (`campaignSchema`) |
| APIs | Google Gemini (texte + image selon `.env`), client Botpress (`@botpress/client`) selon config |
| Dev | `concurrently` : `vite` + `tsx watch src/server/index.ts` |

---

## Variables d’environnement

**Référence unique (sans secrets)** : `.env.example`  
Les clés réelles vont dans **`.env`** à la racine (fichier ignoré par git).  
Ne jamais committer de clés ; l’endpoint `GET /api/config` indique si Gemini est configuré et si le backend est en mode mock.

---

## Comment lancer (humain ou CI)

- `npm install`
- `npm run dev` — client (souvent `http://localhost:5173`) + API (`PORT` défaut **8787**, voir `.env.example`)
- `npm run build` — build front + `tsc -b`
- `npm run start:server` — API seule en production locale

Le front appelle l’API via `VITE_API_URL` (défaut `http://localhost:8787`).

---

## Flux de données (résumé)

1. L’utilisateur remplit `BriefForm` → objet `CampaignBrief` (types dans `src/types/campaign.ts`).
2. `POST /api/campaigns/generate` ou `POST /api/campaigns/generate-stream` avec JSON validé par `campaignSchema`.
3. `generateAdCampaignWorkflow` enchaîne les étapes (market research, analyse, angles + copy, prompts images, images, recommandation, résumé) et notifie le client en **SSE** si `onProgress` est fourni.
4. Le client (`App.tsx`) fusionne les événements et affiche `CampaignResultsView` (cartes, galeries, Instagram preview).

---

## Fichiers pertinents (carte rapide)

### Racine & config

| Fichier | Rôle |
|---------|------|
| `package.json` | Scripts `dev`, `build`, lint, serveur |
| `.env.example` | Liste des variables (Gemini, Botpress, modèles, URLs, port) |
| `vite.config.ts` | Config Vite |
| `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json` | TypeScript projet / Vite |
| `eslint.config.js` | Lint |
| `index.html` | Point d’entrée HTML, métadonnées, polices |

### Frontend — shell

| Fichier | Rôle |
|---------|------|
| `src/main.tsx` | Montage React |
| `src/App.tsx` | État global génération, fetch **SSE**, bascule formulaire ↔ résultats |
| `src/App.css` | Styles principaux UI (hero, cartes, grilles, chargement) |
| `src/index.css` | Tokens globaux (couleurs, typo, fond) |

### Frontend — composants UI

| Fichier | Rôle |
|---------|------|
| `src/components/BriefForm.tsx` | Formulaire brief + validation côté client (aligné schéma serveur) |
| `src/components/FormSection.tsx` | Sections du formulaire |
| `src/components/CampaignResultsView.tsx` | Page résultats, loaders par section, assemblage des blocs |
| `src/components/AdCopyCard.tsx` | Carte textes par angle |
| `src/components/ImageCard.tsx` | Carte image + prompt repliable |
| `src/components/ResultGallery.tsx` | Grille d’images |
| `src/components/RecommendationPanel.tsx` | Bloc recommandation finale |
| `src/components/InstagramPreview.tsx` | Maquette fil Instagram (+ CSS dédié si présent à côté) |
| `src/components/LoadingWorkflow.tsx` | Barre / timeline pendant génération |
| `src/components/SectionLoader.tsx` | Skeleton par section en streaming |

### Types & schémas

| Fichier | Rôle |
|---------|------|
| `src/types/campaign.ts` | Types du brief et des sorties campagne |
| `src/types/workflow.ts` | Types liés au workflow (si utilisés) |
| `src/types/botpress.ts` | Types payloads Botpress |
| `src/types/generatedAssets.ts` | Types assets générés (si utilisés) |
| `src/lib/campaignSchema.ts` | Schéma Zod = contrat API `POST /api/campaigns/*` |

### Backend — serveur & workflow

| Fichier | Rôle |
|---------|------|
| `src/server/index.ts` | Express : health, config, routes génération, stockage, erreurs Zod |
| `src/server/workflow/generateAdCampaign.ts` | **Cœur métier** : ordre des étapes, appels Gemini / images, `onProgress` |

### Intégrations & libs

| Fichier | Rôle |
|---------|------|
| `src/lib/envGemini.ts` | Chargement env, détection clé Gemini |
| `src/lib/envBotpress.ts` | Statut / config Botpress |
| `src/lib/geminiTextClient.ts` | Appels texte Gemini |
| `src/lib/geminiJson.ts` | Parsing / garde-fous JSON réponses Gemini |
| `src/lib/nanoBananaClient.ts` | Génération d’images (modèle configurable) |
| `src/lib/botpressClient.ts` | Invocations workflow Botpress |
| `src/lib/promptBuilders.ts` | Construction des prompts (si utilisé par le workflow) |
| `src/lib/storage.ts` | Persistance légère des campagnes générées (MVP) |

### Scripts utilitaires

| Fichier | Rôle |
|---------|------|
| `scripts/botpress-ping.ts` | Vérification connexion Botpress (`npm run botpress:ping`) |

---

## API utiles pour un outil externe

| Méthode | Chemin | Description |
|---------|--------|-------------|
| `GET` | `/api/health` | Santé du serveur |
| `GET` | `/api/config` | Gemini configuré, mode mock, modèles, infos Botpress non sensibles |
| `POST` | `/api/campaigns/generate` | Corps = `CampaignBrief` JSON → `CampaignResult` |
| `POST` | `/api/campaigns/generate-stream` | Même corps, réponse **SSE** : événements `progress` puis `complete` ou `error` |

Format SSE : événements `data: <json>` séparés par double saut de ligne (`\n\n`). Le client normalise les fins de ligne Windows.

---

## Nom du package npm

Le dépôt s’appelle **V!BE** côté dossier utilisateur ; dans `package.json`, le champ **`name`** est `v-be` — à ne pas confondre avec le nom produit **AdForge AI** affiché dans l’UI.

---

*Dernière mise à jour du document : généré pour décrire la structure MVP telle que dans le dépôt ; ajuster si de nouvelles routes ou dossiers sont ajoutés.*
