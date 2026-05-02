# Contrat JSON (entrée) et fichiers produits (sortie)

## Entrée : payload `WebsiteInput`

Le schéma canonique est **`WebsiteInputSchema`** dans :

`services/adk/src/schemas/websiteInput.ts`

Les docs suivantes décrivent la **forme fonctionnelle** ; en cas de divergence, **le code Zod fait foi**.

### Bloc `business`

Informations sur l’entreprise servant au ton et au contenu :

- **`name`** — nom affiché (marque).
- **`tagline`** — phrase d’accroche courte.
- **`industry`** — secteur ou catégorie (texte libre).
- **`tone`** — registre souhaité (ex. `premium`, `friendly`) selon les valeurs acceptées par le schéma.

### Bloc `content`

Structure libre enrichie par **`enhanceContent`** : sections additionnelles, textes pour hero / bénéfices / témoignages selon les conventions du générateur HTML (`adk`). Un objet **`sections`** vide `{}` reste valide pour une génération pilotée surtout par `business` + défauts.

### Bloc `assets`

Références aux médias :

- **`logo`** — `{ path, alt }` : chemin fichier local ou URL HTTP(S).
- **`hero`** — idem.
- **`gallery`** — tableau de `{ path, alt }`.

Les chemins relatifs sont résolus au moment de **`copyAssetsToProject`** (cwd du service qui exécute le workflow ou les tools).

## Sortie HTTP (`POST /api/generate-website`)

Voir [API HTTP et bridge](06-api-http-et-bridge.md). Champs principaux :

- **`projectId`** — identifiant du dossier sous `generated-sites/`.
- **`previewUrl`** — chemin relatif pour **`GET`** sur le même hôte Express.
- **`downloadUrl`** — idem pour le ZIP.
- **`files`** — liste nominale des fichiers « racine » du projet (sans énumérer chaque fichier dans `assets/`).
- **`qualityReport`** — objet validé par **`QualityReportSchema`** (`designScore`, `contentScore`, `responsiveScore`, `errorsDetected`, `fixesApplied`, `checks`, et optionnellement **`visionSummary`**, **`visionSource`** lorsque la génération passe par l’agent avec rapport vision).
- **`generationMeta`** *(optionnel)* — **`GenerationMetaSchema`** (`orchestrator`, **`visionSource`**, **`htmlMode`**, états Cognitive, drapeaux stricts, **`themeTokensApplied`**). Permet de tracer si la réponse est passée par **`adk_execute`** ou par le workflow legacy ; voir aussi [Botpress SDK : schémas et intégration](11-botpress-sdk-schemas-et-integration.md) § observabilité.

## Fichiers sur disque par projet

| Fichier | Contenu |
|---------|---------|
| `index.html` | Landing finale ; références relatives aux assets copiés. |
| `content.json` | Par défaut legacy : input normalisé. Agent : objet enrichi (`visionReport`, `designPlanSummary`, métadonnées pipeline). |
| `assets.json` | Chemins relatifs effectivement utilisés (logo, hero, gallery). |
| `quality-report.json` | Rapport complet pour juges / QA. |
| `README.md` | Texte minimal listant les artefacts et le lien preview API. |
| `assets/*` | Binaires ou SVG téléchargés / copiés. |

## ZIP téléchargé

Le ZIP inclut les fichiers listés dans la route download (**`ZIP_FILES`** dans `api`) plus le répertoire **`assets/`** s’il existe, pour une archive **auto-portante** hors connexion.
