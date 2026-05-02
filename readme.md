# Botpress hackathon — dépôt

- **Landing / Express / Botpress ADK** : [WebsiteGenerator/README.md](WebsiteGenerator/README.md).
- **AdForge (campagnes + pont vers le site)** : [ContentGeneration/README.md](ContentGeneration/README.md).
- **Frontend V!BE** : [frontend/docs/INTEGRATION_HANDOFF.md](frontend/docs/INTEGRATION_HANDOFF.md).
- **Import Google Maps** : [GoogleMapsimporter/](GoogleMapsimporter/) (serveur `8810`).

## Démarrer la stack intégrée V!BE → AdForge → WebsiteGenerator

À la racine :

```bash
npm install
npm run install:all
npm run dev:all
```

| Service | Port | Rôle |
|--------|------|------|
| WebsiteGenerator (`npm run dev`) | **8080** (API sur **`0.0.0.0`** par défaut), **8799** (bridge idem) | Génère `index.html` + preview |
| ContentGeneration (`npm run dev:server`) | **8787** (`HOST` défaut **`0.0.0.0`**) | Campagnes AdForge, `/api/vibe/*`, `/api/website/generate-from-campaign` |
| Frontend V!BE (`npm run dev`) | **5174** (`host` **`0.0.0.0`**) | Wizard + résultats + bouton « Generate website » |

Pour ouvrir depuis une autre machine : `http://<IP-du-PC>:8080` (API démo), `:8787` (AdForge), `:5174` (V!BE). `HOST=127.0.0.1` reste possible pour limiter au poste local.

Variables utiles :

- **ContentGeneration** `.env` : `GEMINI_API_KEY` (ou mode mock), `WEBSITE_GENERATOR_URL`, `ADFORGE_PUBLIC_URL` (URLs des images uploadées).
- **Frontend** `frontend/.env.development` : `VITE_ADFORGE_API_URL=http://127.0.0.1:8787`.
