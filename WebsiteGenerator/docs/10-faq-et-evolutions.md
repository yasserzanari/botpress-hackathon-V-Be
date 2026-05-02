# FAQ, limites connues et pistes d’évolution

## Pourquoi deux pipelines (legacy + agent) ?

- Le **legacy** garantit une base **toujours fonctionnelle** sans infrastructure LLM ni bridge.
- L’**agent** démontre l’usage **Botpress Runtime / ADK** (tools, execute worker, Cognitive) tout en réutilisant le même socle **`adk`** pour la vérité terrain HTML et fichiers.

## Le projet utilise-t-il Botpress Cloud obligatoirement ?

Non pour la structure du code : tout peut tourner **localement**. En revanche, les appels **Cognitive** réels dépendent d’un **client Botpress correctement configuré** (**`BP_TOKEN`/`ADK_TOKEN`**, **`ADK_BOT_ID`**, `.env` chargé au démarrage du bridge — voir [Configuration](07-configuration-et-env.md)). Sans cela, les branches **`catch`** basculent vers des **fallbacks** (vision heuristique, HTML déterministe), sauf modes stricts **`WEBSITE_GEN_REQUIRE_*`**.

Pour le détail des **schémas SDK** (**`Autonomous.Tool`**, **`z`** vs **`zod`** métier), voir [11-botpress-sdk-schemas-et-integration.md](11-botpress-sdk-schemas-et-integration.md).

## Pourquoi le bundle fait ~26 Mo ?

**esbuild** agrège `@botpress/runtime` et une grande partie de ses dépendances transitives pour éviter les problèmes de résolution **ESM** sous Node. Ce n’est pas la taille du code métier du hackathon ; c’est surtout la **surface runtime Botpress**.

## Puis-je supprimer esbuild plus tard ?

Oui si votre environnement d’exécution :

- utilise **Bun** (souvent mieux toléré par les paquets Botpress), ou
- applique un **patch** aux imports des sous-modules (`@botpress/zai`, etc.), ou
- migre vers une **version** des paquets qui exporte des entrées Node-compatibles strictes.

## Limites fonctionnelles actuelles

- Pas de **file d’attente** distribuée : une longue génération bloque une requête HTTP jusqu’au timeout.
- Pas de **streaming** du HTML pendant la génération.
- Les **politiques de licence** des images distantes sont à la charge de l’utilisateur (mentions README / conformité).

## Évolutions possibles

1. **Endpoint `/api/status/:jobId`** avec worker Redis ou queue pour découpler temps LLM et UX.
2. **Cache** par hash d’input pour éviter de régénérer un site identique.
3. **Séparation design_plan / validate** en tools encore plus fins pour forcer des étapes auditables par jury.
4. **Docker Compose** : service `api`, service `bridge`, volume partagé `generated-sites`.
5. **Tests unitaires** ciblés sur `validateHtmlQuality` et sur chaque tool avec mock du `WebsiteAgentCtx`.

## Où ouvrir une issue dans un hackathon interne ?

Documenter : commande exacte, valeurs d’env (sans secrets), extrait JSON minimal reproduisant le problème, et logs bridge si `BOTPRESS_BRIDGE_URL` est utilisé.
