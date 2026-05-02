import fs from 'node:fs'
import path from 'node:path'
import { config } from 'dotenv'

/**
 * Charge les fichiers `.env` avant `@botpress/runtime` pour que `client`
 * (BP_TOKEN / ADK_BOT_ID / ADK_API_URL) soit résolu correctement hors `adk run`.
 * Ordre : racine **`WebsiteGenerator/`** puis dossiers parents ; le `.env` **le plus proche du cwd** gagne (`override: true`).
 */
function loadDotenvFiles(): void {
  const cwd = process.cwd()
  const roots = [
    path.join(cwd, '..', '..', '.env'),
    path.join(cwd, '..', '.env'),
    path.join(cwd, '.env'),
  ]
  for (const file of roots) {
    if (fs.existsSync(file)) {
      config({ path: file, override: true })
    }
  }
}

loadDotenvFiles()

export function standaloneBotpressCredentialsOk(): boolean {
  const token = process.env.BP_TOKEN || process.env.ADK_TOKEN
  return Boolean(token?.trim() && process.env.ADK_BOT_ID?.trim())
}
