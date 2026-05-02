import type { Request, Response } from 'express'
import path from 'node:path'
import fs from 'node:fs/promises'
import type { Env } from '../env.js'

export function makePreviewRoute(env: Env) {
  return async function previewRoute(req: Request, res: Response) {
    const rawId = req.params.projectId
    const projectId = String(Array.isArray(rawId) ? rawId[0] : rawId)
    const filePath = path.join(env.GENERATED_SITES_ROOT, projectId, 'index.html')
    try {
      const html = await fs.readFile(filePath, 'utf8')
      res.setHeader('Content-Type', 'text/html; charset=utf-8')
      res.send(html)
    } catch {
      res.status(404).send('Not found')
    }
  }
}

