# AdForge AI (Hackathon MVP)

MVP full-stack pour generer des campagnes publicitaires avec Botpress, Gemini et Nano Banana 2.

## Stack

- Frontend: React + Vite + TypeScript
- Backend: Node.js + Express + TypeScript
- Workflow: declenchement Botpress (`createWorkflow` Runtime API ou webhook), puis pipeline Gemini / Nano Banana
- LLM copy: Gemini 3 Pro (`gemini-3.1-pro-preview`)
- Image gen: Nano Banana 2 (`gemini-3.1-flash-image-preview`)

## Fonctionnalites livrees

- Formulaire de brief multi-sections (entreprise, audience, objectif, style, formats, assets)
- Progression workflow + **chargement par section** (SSE `generate-stream`) pendant les appels Gemini / Nano Banana
- Resultats campagne:
  - analyse marketing
  - 3 angles
  - copies ads
  - prompts images
  - 3 images
  - recommandation finale
- Section "Futur volet site web" prete pour un futur workflow `generate_landing_page`
- Routes API dediees pour campagne/copy/image
- Mode mock automatique si cles absentes

## Installation

```bash
npm install
```

Creer `.env` depuis l'exemple:

```powershell
Copy-Item .env.example .env
```

## Variables d'environnement

```env
GEMINI_API_KEY=
GEMINI_TEXT_MODEL=gemini-3.1-pro-preview
NANO_BANANA_MODEL=gemini-3.1-flash-image-preview

BOTPRESS_WEBHOOK_URL=
BOTPRESS_WEBHOOK_SECRET=
BOTPRESS_API_KEY=
BOTPRESS_BOT_ID=
BOTPRESS_WORKFLOW_ID=generate_ad_campaign

APP_BASE_URL=http://localhost:5173
VITE_API_URL=http://localhost:8787
PORT=8787
```

Ne jamais hardcoder les cles API dans le code.

### Botpress — checklist hackathon

1. Dans Botpress Studio, un workflow avec le **meme nom** que `BOTPRESS_WORKFLOW_ID` (defaut : `generate_ad_campaign`).
2. Soit **`BOTPRESS_WEBHOOK_URL`** (integration Webhook), soit **`BOTPRESS_API_KEY`** (PAT) + **`BOTPRESS_BOT_ID`**.
3. Verifier la connexion : `npm run botpress:ping` (cree une execution test du workflow).
4. Au demarrage du serveur, la ligne `[env] Botpress: mode=...` confirme mock / webhook / runtime.

## Lancement

```bash
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:8787`

## Endpoints backend

- `POST /api/campaigns/generate` (reponse JSON unique)
- `POST /api/campaigns/generate-stream` (**SSE** : progression temps reel par etape, puis `complete` avec la campagne sauvegardee)
- `GET /api/campaigns/:id`
- `POST /api/images/generate`
- `POST /api/copy/generate`
- `GET /api/health`

## Mode mock

Le mode mock est utilise automatiquement si les credentials requis sont absents.
Cela permet une demo hackathon complete sans bloquer sur les integrations externes.

## Points d'integration

- Botpress: `src/lib/botpressClient.ts`
- Gemini text: `src/lib/geminiTextClient.ts`
- Nano Banana image: `src/lib/nanoBananaClient.ts`
- Workflow principal: `src/server/workflow/generateAdCampaign.ts`
