import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Racine du package `ContentGeneration/` (ne dépend pas de `process.cwd()`). */
export const CONTENT_GENERATION_ROOT = path.resolve(__dirname, "..", "..");

/**
 * Charge les clés API et la config depuis les fichiers `.env` du projet AdForge.
 *
 * Ordre : dépôt parent (optionnel), puis **`ContentGeneration/.env`**, puis **`.env.local`**
 * (chaque étape peut écraser les clés précédentes — **le dossier ContentGeneration fait foi**).
 */
export function loadContentGenerationDotenv(): void {
  const root = CONTENT_GENERATION_ROOT;
  const repoRootEnv = path.join(path.resolve(root, ".."), ".env");
  const envFile = path.join(root, ".env");
  const envLocal = path.join(root, ".env.local");

  if (fs.existsSync(repoRootEnv)) {
    config({ path: repoRootEnv });
  }
  if (fs.existsSync(envFile)) {
    config({ path: envFile, override: true });
  }
  if (fs.existsSync(envLocal)) {
    config({ path: envLocal, override: true });
  }
}

loadContentGenerationDotenv();
