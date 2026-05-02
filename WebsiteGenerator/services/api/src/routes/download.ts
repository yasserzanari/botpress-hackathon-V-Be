import type { Request, Response } from 'express'
import path from 'node:path'
import fs from 'node:fs/promises'
import archiver from 'archiver'
import type { Env } from '../env.js'

const ZIP_FILES = ['index.html', 'content.json', 'assets.json', 'README.md', 'quality-report.json'] as const

export function makeDownloadRoute(env: Env) {
  return async function downloadRoute(req: Request, res: Response) {
    const rawId = req.params.projectId
    const projectId = String(Array.isArray(rawId) ? rawId[0] : rawId)
    const projectDir = path.join(env.GENERATED_SITES_ROOT, projectId)

    try {
      await fs.access(projectDir)
    } catch {
      res.status(404).send('Not found')
      return
    }

    res.setHeader('Content-Type', 'application/zip')
    res.setHeader('Content-Disposition', `attachment; filename="website-${projectId}.zip"`)

    const archive = archiver('zip', { zlib: { level: 9 } })
    archive.on('error', (err) => {
      res.status(500).end(String(err))
    })
    archive.pipe(res)

    for (const f of ZIP_FILES) {
      archive.file(path.join(projectDir, f), { name: f })
    }

    // Include assets folder if present
    const assetsDir = path.join(projectDir, 'assets')
    try {
      await fs.access(assetsDir)
      archive.directory(assetsDir, 'assets')
    } catch {
      // ignore
    }

    await archive.finalize()
  }
}

