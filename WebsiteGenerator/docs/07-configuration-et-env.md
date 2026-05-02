# Configuration et variables d’environnement

## Client Botpress Cloud (identique à `@botpress/runtime` hors contexte ADK)

Pour que **`Cognitive`**, **`client`** et **`adk.execute`** appellent réellement l’API Botpress Cloud, le runtime lit en pratique les variables suivantes (noms à vérifier sur la doc officielle Botpress Cloud pour votre version) :

| Variable | Rôle |
|----------|------|
| **`BP_TOKEN`** ou **`ADK_TOKEN`** | Jeton personnel / API autorisant le workspace cloud. |
| **`ADK_BOT_ID`** | Identifiant du bot cible. |
| **`ADK_API_URL`** | URL de l’API (souvent `https://api.botpress.cloud` si non surchargée). |

Sans ces valeurs correctes, **Cognitive** échoue et, en mode non strict, les tools retombent sur des heuristiques locales (vision / HTML).

### Fichiers `.env` (SDK hors `adk run`)

Au démarrage du bridge, **`dotenv`** charge jusqu’à trois fichiers depuis le **cwd du processus** (ordre : **`WebsiteGenerator/.env`**, puis **`services/.env`**, puis **`services/botpress-agent/.env`** si le cwd est ce dossier). Le dernier fichier présent dans cette chaîne **écrase** les clés précédentes (`override: true`). Modèle : **`services/botpress-agent/.env.example`**.

### Diagnostic rapide

- **`GET /health?sdk=1`** sur le bridge : indique si **`credentialsConfigured`** (jeton + `ADK_BOT_ID`), si **`skipLlm`** est actif et l’URL API utilisée.

## Mode SDK strict (`adk.execute` uniquement)

| Variable | Effet |
|----------|--------|
| **`WEBSITE_GEN_BOTPRESS_SDK_STRICT`** | Si activée sans **`WEBSITE_GEN_AGENT_SKIP_LLM`**, une exécution **`adk.execute`** qui ne se termine pas sur l’exit **`website_ready`** (ou qui lève) **provoque une erreur** : pas de repli automatique vers les tools séquentiels. Utile pour valider une démo Botpress Cloud réelle. |

## Mode strict Botpress (démo « réelle », pas de fallback silencieux)

Toutes deux acceptent **`1`**, **`true`** ou **`yes`** (insensible à la casse).

| Variable | Effet |
|----------|--------|
| **`WEBSITE_GEN_REQUIRE_COGNITIVE_VISION`** | Si activé, l’outil **`vision_analyze_brand`** **échoue** si l’appel Cognitive ou le JSON vision (schéma étendu avec couleurs `#RRGGBB`) est invalide : **pas** de `heuristic_fallback`. |
| **`WEBSITE_GEN_REQUIRE_COGNITIVE_HTML`** | Si activé, **`generate_landing_html`** **échoue** si **`cognitiveGenerateHtml`** ne renvoie pas de HTML valide : **pas** de repli **`generateWebsiteHtml`**. |

**Hackathon / démo avec orchestration LLM** : ne **pas** définir **`WEBSITE_GEN_AGENT_SKIP_LLM`** (ou la laisser vide) pour permettre **`adk.execute`** lorsque les quotas le permettent. La CI et les smokes peuvent garder **`WEBSITE_GEN_AGENT_SKIP_LLM=1`** pour enchaîner les tools sans clés.

## API (`services/api`)

Variables lues via **`src/env.ts`** (Zod + défauts).

| Variable | Défaut (indicatif) | Description |
|----------|-------------------|-------------|
| `HOST` | `0.0.0.0` | Adresse d’écoute Express (`0.0.0.0` = LAN + local ; `127.0.0.1` = machine seule). |
| `PORT` | `8080` | Port d’écoute Express. |
| `GENERATED_SITES_ROOT` | résolu depuis `cwd` vers `../../generated-sites` | Dossier racine des projets générés. |
| `MAX_FIX_ITERATIONS` | `3` | Itérations max pour `autoFixHtml` (legacy et agent). |
| `BOTPRESS_BRIDGE_URL` | _(vide)_ | URL de base du bridge (ex. `http://127.0.0.1:8799`). Si défini, la génération passe par HTTP. |
| `BOTPRESS_BRIDGE_TIMEOUT_MS` | `120000` | Timeout total pour la requête `fetch` vers le bridge. |

### Chemins relatifs

Les défauts supposent souvent que le **cwd** au lancement est **`services/api`** (`npm run dev` depuis le workspace). Si vous lancez depuis la racine `WebsiteGenerator/`, surchargez **`GENERATED_SITES_ROOT`** en absolu pour éviter les surprises.

## Bridge (`services/botpress-agent`)

| Variable | Défaut | Description |
|----------|--------|-------------|
| `BOTPRESS_BRIDGE_HOST` | `0.0.0.0` | Adresse d’écoute du bridge. |
| `BOTPRESS_BRIDGE_PORT` | `8799` | Port HTTP du bridge. |
| `GENERATED_SITES_ROOT` | même logique que README | Doit correspondre à l’API. |
| `MAX_FIX_ITERATIONS` | `3` | Identique sémantique à l’API. |
| `WEBSITE_GEN_AGENT_SKIP_LLM` | _(vide)_ | Si `1` / `true`, pas d’`adk.execute` LLM : enchaînement direct des tools (CI/smoke). **Vide + jeton Cloud** ⇒ orchestration **`adk.execute`** réelle. |
| `WEBSITE_GEN_BOTPRESS_SDK_STRICT` | _(vide)_ | Pas de fallback tools si **`adk.execute`** échoue ou ne termine pas correctement (voir section Mode SDK strict). |
| `WEBSITE_GEN_REQUIRE_COGNITIVE_VISION` | _(vide)_ | Mode strict vision (voir section « Mode strict Botpress »). |
| `WEBSITE_GEN_REQUIRE_COGNITIVE_HTML` | _(vide)_ | Mode strict HTML Cognitive (voir section « Mode strict Botpress »). |
| `WEBSITE_GEN_AGENT_ITERATIONS` | `28` | Plafond d’itérations pour `adk.execute`. |
| `WEBSITE_GEN_AGENT_VERBOSE` | _(vide)_ | Si `1`, logs stderr sur skip LLM et erreurs `adk.execute` avant fallback tools. |
| `WEBSITE_GEN_VISION_MODEL` | `openai:gpt-4o-2024-11-20` | Modèle pour l’analyse multimodiale. |
| `WEBSITE_GEN_HTML_MODEL` | voir ci-dessous | Modèle pour la génération HTML JSON. |
| `WEBSITE_GEN_AUTONOMOUS_MODEL` | défini dans `agent.config.ts` | Modèle autonomous Botpress ; peut piloter le comportement global selon version runtime. |

Si **`WEBSITE_GEN_HTML_MODEL`** est absent, la chaîne utilise **`WEBSITE_GEN_AUTONOMOUS_MODEL`** puis une valeur interne documentée dans le code (`createWebsiteTools.ts`).

## Fichier `agent.config.ts`

- **`defaultModels.autonomous`** et **`defaultModels.zai`** peuvent être surchargés par les variables **`WEBSITE_GEN_AUTONOMOUS_MODEL`** et **`WEBSITE_GEN_ZAI_MODEL`**.
- **`dependencies.integrations`** est fourni comme objet vide avec assertion de type : le schéma ADK exige ce champ même si ce hackathon n’installe pas d’intégrations Botpress Cloud.

## Tests smoke (`services/api/src/test/smoke.ts`)

| Variable | Effet |
|----------|--------|
| `SMOKE_REMOTE` | Si `1`, payload avec URLs Wikimedia au lieu des fichiers `sample-assets`. |
| `SMOKE_USE_BRIDGE` | Si `1`, démarre le bundle `dist/bundle/server.cjs` et définit `BOTPRESS_BRIDGE_URL`. |
| `SMOKE_BRIDGE_PORT` | Port du sous-processus bridge (défaut `8799`). |
| `SMOKE_MIN_DESIGN_SCORE` | Score **`designScore`** minimal exigé (défaut **75**). |
| `SMOKE_MIN_CONTENT_SCORE` | Score **`contentScore`** minimal (défaut **70**). |
| `SMOKE_BRIDGE_DEBUG` | Si `1`, stdout/stderr du sous-processus bridge hérités (debug smoke avec bridge). |

Par défaut, **`WEBSITE_GEN_AGENT_SKIP_LLM=1`** est appliqué lorsque `SMOKE_USE_BRIDGE=1` et que vous n’avez pas déjà défini la variable — pour permettre une CI sans clés LLM.

## Production (recommandations)

- Fixer **`GENERATED_SITES_ROOT`** en chemin **absolu** sur le serveur.
- Si vous utilisez le bridge : supervisez les deux processus (API + bridge) ou conteneurisez-les avec le **même volume** pour `generated-sites`.
- Ajuster **`BOTPRESS_BRIDGE_TIMEOUT_MS`** si la vision + génération HTML prend plus de deux minutes.
