# API HTTP et communication

Ce module expose un **petit serveur Express** qui encapsule le workflow **`importGoogleMapsBusiness`**. Il parle à **Google Places API (classique)** : Text Search, Place Details, Place Photo (`maps.googleapis.com/maps/api/place/...`).

---

## Démarrage

Depuis la racine du package **`GoogleMapsimporter/`** :

```bash
npm install
npm run build
```

Variables minimales :

```powershell
$env:GOOGLE_MAPS_API_KEY = "<cle_complète_google_cloud>"
npm run start
```

Ou en développement (sans build) :

```powershell
$env:GOOGLE_MAPS_API_KEY = "<cle>"
npm run dev
```

Par défaut le serveur écoute **`127.0.0.1`** uniquement.

---

## Variables d’environnement

| Variable | Obligatoire | Défaut | Rôle |
|----------|-------------|--------|------|
| **`GOOGLE_MAPS_API_KEY`** | Oui pour tout appel Places / photo | — | Clé API GCP avec **Places API** activée (endpoints legacy `/maps/api/place/...`). |
| **`IMPORTER_HTTP_PORT`** | Non | `8810` | Port HTTP local. |
| **`IMPORTER_PUBLIC_BASE_URL`** | Non | `http://127.0.0.1:<port>` | Base utilisée pour construire les URLs **`assets.productImages`** (proxy photo interne). Les slashes finaux sont ignorés. |

Une clé Google Maps complète fait typiquement **environ 39 caractères**. Si les tests ou curl répondent **`REQUEST_DENIED`** / *invalid API key*, vérifier que la variable contient bien **toute** la chaîne (pas un placeholder court) dans **le même terminal** que celui qui lance Node.

---

## Routes

### `GET /health`

Contrôle rapide du service.

**Réponse 200** (exemple) :

```json
{ "ok": true, "service": "google-maps-importer" }
```

---

### `POST /api/import-google-business`

Transforme une entrée utilisateur (nom, ville, URL Maps, `place_id`) en **un objet JSON campagne** validé par **`CampaignSchema`**.

#### Corps attendu (`BusinessImportInputSchema`)

| Champ | Type | Obligatoire | Description |
|-------|------|-------------|-------------|
| **`input`** | `string` | Oui | URL Google Maps, `place_id`, ou nom / requête texte. |
| **`preferredLanguage`** | `"fr"` \| `"en"` \| `"bilingual"` | Non | Langue préférée pour les textes inférés. |
| **`targetGeoFallback`** | `string` (≥ 2) | Non | Ex. `Montréal, Québec, Canada` — réduit les ambiguïtés (**`MULTIPLE_MATCHES`**). |
| **`objectiveHint`** | `string` | Non | Si égale à une valeur enum connue du mapper, peut orienter **`objective.type`**. |
| **`formatHints`** | tableau `"4:5"` \| `"9:16"` \| `"1:1"` \| `"16:9"` | Non | 1 à 4 formats ; défaut raisonnable si absent. |

Exemple :

```json
{
  "input": "Fairmount Bagel",
  "preferredLanguage": "fr",
  "targetGeoFallback": "Montréal, Québec, Canada",
  "formatHints": ["4:5", "9:16"]
}
```

#### Succès (**200**)

Le corps est **exactement** l’objet **`campaign`** (pas d’enveloppe `{ success: true }`). Structure : **`company`**, **`objective`**, **`audience`**, **`style`**, **`formats`**, **`assets`**.

Voir **`src/schemas/campaignSchema.ts`** pour les enums et contraintes Zod.

#### Erreurs (JSON)

Toujours au minimum **`error`** et **`message`**. Pour **`GOOGLE_MAPS_API_ERROR`**, un champ optionnel **`detail`** peut contenir le message renvoyé par Google (sans exposer la clé).

| Statut HTTP | `error` |
|-------------|---------|
| **400** | `INVALID_INPUT` |
| **404** | `BUSINESS_NOT_FOUND` |
| **409** | `MULTIPLE_MATCHES` (+ tableau **`matches`**) |
| **500** | `MISSING_GOOGLE_MAPS_API_KEY`, `INTERNAL_ERROR` |
| **502** | `GOOGLE_MAPS_API_ERROR` |

---

### `GET /api/google-photo?ref=<photo_reference>`

Proxy serveur vers **Place Photos**. Évite de mettre la clé API dans le JSON campagne : **`assets.productImages`** pointent vers cette route locale avec **`ref`** encodé.

**Succès :** flux binaire image (**200**).  
**Erreurs :** JSON **`MISSING_GOOGLE_MAPS_API_KEY`**, **`INVALID_REQUEST`** (ref manquant), **`GOOGLE_MAPS_API_ERROR`**.

---

## Exemples d’appel client

### PowerShell (`Invoke-RestMethod`)

```powershell
$uri = "http://127.0.0.1:8810/api/import-google-business"
$body = @{
  input = "St-Viateur Bagel"
  targetGeoFallback = "Montréal, QC"
  preferredLanguage = "fr"
} | ConvertTo-Json
Invoke-RestMethod -Uri $uri -Method Post -Body $body -ContentType "application/json; charset=utf-8"
```

### curl.exe avec fichier JSON (recommandé sous Windows pour éviter les problèmes d’échappement)

Créer **`body.json`** puis :

```powershell
curl.exe -X POST "http://127.0.0.1:8810/api/import-google-business" `
  -H "Content-Type: application/json" `
  --data-binary "@body.json"
```

---

## Usage programmatique (sans HTTP)

Depuis un autre package Node du monorepo :

```typescript
import {
  executeImportGoogleMapsBusinessWorkflow,
} from '@hackathon/google-maps-importer' // ou chemin fichier compilé selon votre lien npm

const result = await executeImportGoogleMapsBusinessWorkflow(
  { input: '…', targetGeoFallback: 'Montréal, Québec, Canada' },
  { publicBaseUrl: 'http://127.0.0.1:8810' },
)

if (!result.ok) {
  console.error(result.body)
} else {
  // result.campaign → envoyer tel quel à votre API aval (ex. génération pub)
}
```

---

## Tests

- **`npm test`** : tests parse URL sans réseau ; si **`GOOGLE_MAPS_API_KEY`** est défini **avec une clé valide**, un test d’intégration appelle Google (voir **`src/importWorkflow.test.ts`**).
- **`npm run test:e2e`** : script **`scripts/e2e-montreal.ts`** — même flux, sortie résumée.

---

## Google Cloud

Activer **Places API** pour les URLs **`https://maps.googleapis.com/maps/api/place/textsearch/json`**, **`.../details/json`**, **`.../photo`**. Ce dépôt **n’utilise pas** par défaut **Places API (New)** (`places.googleapis.com/v1/...`).
