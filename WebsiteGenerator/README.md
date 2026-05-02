# WebsiteGenerator

Système hackathon : **Express** (serveur HTTP) + **Botpress Runtime / ADK** (`adk.execute` en mode worker + `Autonomous.Tool`) pour générer une landing premium (`index.html` Tailwind CDN + animations), avec prévisualisation et ZIP.

## Démarrage rapide

Depuis `WebsiteGenerator/` :

```bash
npm install
npm run dev
```

- API démo : **`http://localhost:8080/`** (ou `http://<IPmachine>:8080` depuis un autre appareil sur le réseau).
- Écoute par défaut sur **`0.0.0.0`** pour l’API et le bridge (`HOST`, `BOTPRESS_BRIDGE_HOST`). Pour n’écouter que localement : **`HOST=127.0.0.1`** et **`BOTPRESS_BRIDGE_HOST=127.0.0.1`**.
- Port API : **`PORT`** (défaut `8080`).
- Bridge agent (écoute par défaut `127.0.0.1:8799`) : lancé en parallèle ; définissez **`BOTPRESS_BRIDGE_URL=http://127.0.0.1:8799`** sur l’API pour déléguer la génération au bridge au lieu du workflow TS legacy.

Scripts utiles :

- `npm run dev:api` — uniquement Express (+ build ADK helpers).
- `npm run dev:bridge` — uniquement le bridge `@website-generator/botpress-agent`.

## Variables d’environnement

### API (`@website-generator/api`)

| Variable | Défaut | Rôle |
|----------|--------|------|
| `PORT` | `8080` | Port Express |
| `GENERATED_SITES_ROOT` | `../../generated-sites` (relatif au cwd du service api) | Dossier des sites générés |
| `MAX_FIX_ITERATIONS` | `3` | Boucles auto-fix HTML |
| `BOTPRESS_BRIDGE_URL` | _(vide)_ | Si défini, `POST /api/generate-website` appelle le bridge au lieu du workflow `@website-generator/adk` |
| `BOTPRESS_BRIDGE_TIMEOUT_MS` | `120000` | Timeout HTTP vers le bridge |

### Bridge Botpress (`@website-generator/botpress-agent`)

| Variable | Défaut | Rôle |
|----------|--------|------|
| `BOTPRESS_BRIDGE_PORT` | `8799` | Port du mini serveur Express interne |
| `GENERATED_SITES_ROOT` | même convention que l’API | Doit pointer vers **le même dossier** que l’API pour preview/ZIP |
| `MAX_FIX_ITERATIONS` | `3` | Idem validation HTML |
| `WEBSITE_GEN_AGENT_SKIP_LLM` | _(vide)_ | Si `1` / `true`, enchaîne les tools sans **`adk.execute`** (CI sans clés). Laisser vide + **`BP_TOKEN`**/**`ADK_BOT_ID`** ⇒ orchestration SDK réelle. |
| `WEBSITE_GEN_BOTPRESS_SDK_STRICT` | _(vide)_ | Si `1` / `true`, pas de fallback séquentiel si **`adk.execute`** échoue ou ne termine pas sur **`website_ready`**. |
| `WEBSITE_GEN_AGENT_ITERATIONS` | `28` | Plafond d’itérations **`adk.execute`** |
| `BP_TOKEN` ou `ADK_TOKEN` | _(vide)_ | Jeton Botpress Cloud (requis pour **`client`** / **Cognitive**) |
| `ADK_BOT_ID` | _(vide)_ | Identifiant du bot Cloud |
| `ADK_API_URL` | `https://api.botpress.cloud` | URL API si surcharge nécessaire |
| `WEBSITE_GEN_VISION_MODEL` | `openai:gpt-4o-2024-11-20` | Modèle multimodal analyse brand |
| `WEBSITE_GEN_HTML_MODEL` | `WEBSITE_GEN_AUTONOMOUS_MODEL` ou mini OpenAI | Modèle génération HTML JSON |
| `WEBSITE_GEN_AUTONOMOUS_MODEL` | défini dans `agent.config.ts` | Surcharge modèle autonomous |

Si `BOTPRESS_BRIDGE_URL` est défini mais le bridge est injoignable, l’API répond **`503`** avec `BRIDGE_UNAVAILABLE`.

Le bridge est compilé en **bundle CommonJS** (`esbuild`) car les paquets Botpress (`@botpress/zai`, etc.) utilisent des imports ESM sans extension, peu compatibles avec `node dist/…` nu sous Windows.

## Endpoints

- `POST /api/generate-website`
- `GET /preview/:projectId`
- `GET /download/:projectId`

## Output

Fichiers sous `WebsiteGenerator/generated-sites/{projectId}/` :

- `index.html`
- `content.json` (payload enrichi + `visionReport` / plan design si agent)
- `assets.json`
- `quality-report.json`
- `README.md`

## Documentation détaillée

Voir le dossier **[docs/](docs/README.md)** (architecture, stack Botpress, agent, API, configuration, tests).

Guide **SDK Botpress + schémas** (**`Autonomous.Tool`**, **`z`** vs **`zod`**) : **[docs/11-botpress-sdk-schemas-et-integration.md](docs/11-botpress-sdk-schemas-et-integration.md)**.

Contrôle rapide des paquets Botpress après installation :

```bash
npm run verify:botpress
```

## Tests smoke

```bash
npm run test:smoke
```

Matrice **legacy + bridge** (vérif Botpress, build complet, deux passes isolées) :

```bash
npm run test:smoke:matrix
```

- Par défaut : workflow legacy dans le process API (sans bridge).
- `SMOKE_USE_BRIDGE=1` : démarre le bridge compilé et fixe `BOTPRESS_BRIDGE_URL` (skip LLM par défaut pour CI sans clés). Variable optionnelle `SMOKE_BRIDGE_PORT` (défaut `8799`).
