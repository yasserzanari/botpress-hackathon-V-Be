import fs from 'node:fs/promises'
import path from 'node:path'
import type { WebsiteInput } from '../schemas/websiteInput.js'
import type { QualityReport } from '../types/qualityReport.js'

export type SaveProjectParams = {
  rootDir: string
  projectId: string
  html: string
  input: WebsiteInput
  /** Si défini, remplace le corps de content.json (ex: input enrichi vision/agent). */
  contentPayload?: unknown
  copiedAssets: { logo?: string; hero?: string; gallery: string[] }
  qualityReport: QualityReport
}

export async function saveProject(params: SaveProjectParams) {
  const projectDir = path.join(params.rootDir, params.projectId)
  const assetsDir = path.join(projectDir, 'assets')
  await fs.mkdir(assetsDir, { recursive: true })

  const writeJson = async (file: string, data: unknown) =>
    fs.writeFile(path.join(projectDir, file), JSON.stringify(data, null, 2), 'utf8')

  await fs.writeFile(path.join(projectDir, 'index.html'), params.html, 'utf8')
  await writeJson('content.json', params.contentPayload ?? params.input)
  await writeJson('assets.json', params.copiedAssets)
  await writeJson('quality-report.json', params.qualityReport)

  const readme = `# Website ${params.projectId}

Fichiers générés:
- index.html (Tailwind CDN + animations IntersectionObserver)
- content.json (input utilisé)
- assets.json (assets effectivement utilisés)
- quality-report.json (scores + erreurs + corrections)

## Preview
Ouvrir via l'API: /preview/${params.projectId}
`
  await fs.writeFile(path.join(projectDir, 'README.md'), readme, 'utf8')

  return { projectDir, assetsDir }
}

