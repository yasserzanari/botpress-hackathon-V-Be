# Documentation GoogleMapsimporter

Import Google Maps → JSON **campagne** (`CampaignSchema`), orchestré par un workflow Botpress ADK (tools + séquence déterministe).

## Documents

| Fichier | Contenu |
|---------|---------|
| [API HTTP et communication](01-api-http-et-communication.md) | Routes, corps JSON, réponses, erreurs, variables d’environnement, exemples curl / PowerShell |
| [Intégration au système global](02-integration-globale.md) | Place dans le hackathon, lien avec WebsiteGenerator, adaptation `Campaign` → autre schéma, ports |

## Emplacement du code

Racine du package : `GoogleMapsimporter/` (à côté de `WebsiteGenerator/` dans le dépôt hackathon).

Schémas : `src/schemas/businessImportInputSchema.ts`, `src/schemas/campaignSchema.ts`.  
Serveur HTTP : `src/http/server.ts`.  
Workflow : `src/botpress/workflows/importGoogleMapsBusiness.ts`.
