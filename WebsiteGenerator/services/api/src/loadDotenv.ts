import fs from 'node:fs'
import path from 'node:path'
import { config } from 'dotenv'

/**
 * Charge les `.env` avant `getEnv()` pour que HOST, BOTPRESS_BRIDGE_URL, etc.
 * viennent bien des fichiers d’environnement (pas seulement du shell).
 *
 * Ordre : du plus « général » au plus proche du cwd du process — **chaque fichier
 * suivant écrase les clés précédentes** (`override: true`), comme pour le bridge.
 *
 * Depuis `services/api` : racine hackathon → WebsiteGenerator → services → api.
 */
export function loadApiDotenv(): void {
  const cwd = process.cwd()
  const candidates = [
    path.join(cwd, '..', '..', '..', '.env'),
    path.join(cwd, '..', '..', '.env'),
    path.join(cwd, '..', '.env'),
    path.join(cwd, '.env'),
  ]
  for (const file of candidates) {
    if (fs.existsSync(file)) {
      config({ path: file, override: true })
    }
  }
}

loadApiDotenv()
