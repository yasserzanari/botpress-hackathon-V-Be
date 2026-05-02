# Intégration au système global (hackathon)

Ce document positionne **GoogleMapsimporter** par rapport au reste du dépôt et décrit **comment brancher** sa sortie dans une chaîne plus large.

---

## 1. Vue d’ensemble des briques

```
┌─────────────────────────┐     Places API          ┌──────────────────┐
│   GoogleMapsimporter    │ ───────────────────────►│  Google Cloud    │
│   (Express + workflow)   │ ◄──────────────────────│  Places (legacy) │
└───────────┬─────────────┘                         └──────────────────┘
            │
            │ POST /api/import-google-business
            │ réponse 200 = Campaign JSON
            ▼
┌─────────────────────────┐
│  Orchestrateur maison   │  ◄── Non inclus dans ce dépôt tel quel
│  (API gateway, bot,     │      (ex. service « campaigns » sur un port dédié).
│   worker, script CI)    │
└───────────┬─────────────┘
            │
            │ adapter si nécessaire
            ▼
┌─────────────────────────┐     POST /api/generate-website
│   WebsiteGenerator API   │ ─────────────────────────► landing…
│   (WebsiteInputSchema)   │
└─────────────────────────┘
```

**GoogleMapsimporter** produit un **`Campaign`** (pub / persona / formats).  
**WebsiteGenerator** attend un **`WebsiteInput`** (**`business`**, **`content`**, **`assets`**).

Il **n’existe pas** dans ce dépôt de route **`POST /api/campaigns/generate`** ni de référence au port **8787** : si votre « système global » prévoit ce contrat ailleurs, c’est **en amont ou en aval** de ce repo.

---

## 2. Contrats à ne pas confondre

| Système | Schéma principal | Rôle |
|---------|-------------------|------|
| **GoogleMapsimporter** | **`CampaignSchema`** | Entrée campagne pour pipelines pub / créa / LLM aval (hypothèse hackathon). |
| **WebsiteGenerator** | **`WebsiteInputSchema`** | Landing HTML unique + assets locaux / URLs. |

La sortie **`campaign`** **n’est pas** directement **`WebsiteInput`**. Pour enchaîner vers **`POST /api/generate-website`**, il faut une couche **d’adaptation** (mapping ou prompt qui construit `business.tagline`, `content.sections`, chemins `assets.*`).

---

## 3. Modes d’intégration possibles

### A. Microservice HTTP séparé (recommandé pour isoler la clé Google)

1. Déployer **GoogleMapsimporter** sur un host interne avec **`GOOGLE_MAPS_API_KEY`** uniquement côté serveur.
2. Configurer **`IMPORTER_PUBLIC_BASE_URL`** avec l’URL **publique vue par les clients qui consommeront les images** (pour que **`productImages`** restent résolvables), ou faire passer les URLs par votre reverse proxy (`/api/google-photo`).

Les autres services appellent :

```http
POST http://<importer-host>:<port>/api/import-google-business
Content-Type: application/json
```

### B. Bibliothèque Node (`executeImportGoogleMapsBusinessWorkflow`)

Importer le package depuis un orchestrateur dans le même monorepo (workspace npm ou **`file:`**) et appeler **`executeImportGoogleMapsBusinessWorkflow`** après avoir défini **`GOOGLE_MAPS_API_KEY`** dans le process.

Passer **`publicBaseUrl`** cohérent avec l’URL où **`GET /api/google-photo`** sera joignable pour les consommateurs du JSON.

### C. Agent Botpress Cloud / worker

Réutiliser **`createGoogleMapsImporterTools`** (**`src/botpress/importerAdkTools.ts`**) dans un worker qui exécute **`adk.execute`** si vous voulez laisser un LLM orchestrer ; le chemin **HTTP + séquence déterministe** reste la référence pour la prédictibilité et les tests.

---

## 4. Ports usuels dans ce dépôt (mémo)

| Service | Port par défaut (extrait du code / doc) |
|---------|-------------------------------------------|
| **GoogleMapsimporter** | **8810** (`IMPORTER_HTTP_PORT`) |
| **WebsiteGenerator bridge Botpress** | **8799** (`BOTPRESS_BRIDGE_PORT`) |

Ajuster si plusieurs services locaux coexistent.

---

## 5. Chaîne suggestion hackathon

1. **Importer** : `POST …/api/import-google-business` → **`campaign`**.
2. **Adapter** : fonction **`campaignToWebsiteInput(campaign)`** (à écrire dans votre gateway ou dans `WebsiteGenerator` si vous mutualisez).
3. **Générer le site** : `POST …/api/generate-website` avec le **`WebsiteInput`** obtenu.

Les détails du corps **`WebsiteInput`** sont dans **`WebsiteGenerator/docs/09-contrat-json-et-sorties.md`** et **`WebsiteGenerator/services/adk/src/schemas/websiteInput.ts`**.

---

## 6. Sécurité

- Ne **committez pas** **`GOOGLE_MAPS_API_KEY`** (pas de `.env` versionné avec secret).
- Restreindre la clé GCP : API **Places** uniquement + restriction IP / réseau pour backends.
- **`127.0.0.1`** sur l’importer limite l’exposition locale ; pour production, passer derrière un proxy TLS et une auth applicative sur **`POST /api/import-google-business`**.

---

## Liens utiles

- Communication HTTP détaillée : [API HTTP et communication](01-api-http-et-communication.md)
- Doc WebsiteGenerator (landing) : [../../WebsiteGenerator/docs/README.md](../../WebsiteGenerator/docs/README.md)
