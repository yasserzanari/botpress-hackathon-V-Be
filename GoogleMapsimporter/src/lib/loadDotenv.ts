import fs from 'node:fs'
import path from 'node:path'
import { config } from 'dotenv'

/** Charge `.env` à la racine du package puis `.env` du dépôt parent (hackathon). */
export function loadImporterDotenv(): void {
  const cwd = process.cwd()
  const candidates = [
    path.join(cwd, '..', '.env'),
    path.join(cwd, '.env'),
  ]
  for (const file of candidates) {
    if (fs.existsSync(file)) {
      config({ path: file, override: true })
    }
  }
}

loadImporterDotenv()
