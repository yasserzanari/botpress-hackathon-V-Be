import './loadDotenv.js'

import express from 'express'
import cors from 'cors'
import morgan from 'morgan'
import path from 'node:path'
import fs from 'node:fs/promises'

import { getEnv } from './env.js'
import { makeGenerateRoute } from './routes/generate.js'
import { makePreviewRoute } from './routes/preview.js'
import { makeDownloadRoute } from './routes/download.js'
import { demoPageHtml } from './demo/page.js'

const env = getEnv()

async function ensureDirs() {
  await fs.mkdir(env.GENERATED_SITES_ROOT, { recursive: true })
}

await ensureDirs()

const app = express()
app.disable('x-powered-by')
app.use(cors())
app.use(morgan('dev'))
app.use(express.json({ limit: '50mb' }))

// Serve generated assets (images copied into /assets)
app.use('/generated', express.static(env.GENERATED_SITES_ROOT))
app.use('/preview-assets', express.static(env.GENERATED_SITES_ROOT))

app.get('/', (_req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.send(demoPageHtml())
})

app.post('/api/generate-website', makeGenerateRoute(env))
app.get('/preview/:projectId', makePreviewRoute(env))
app.get('/download/:projectId', makeDownloadRoute(env))

// Helper: allow assets referenced as "assets/..." from preview HTML
app.get('/preview/:projectId/assets/:file', async (req, res) => {
  const { projectId, file } = req.params
  const filePath = path.join(env.GENERATED_SITES_ROOT, projectId, 'assets', file)
  res.sendFile(filePath)
})

app.listen(env.PORT, env.HOST, () => {
  // eslint-disable-next-line no-console
  console.log(`API listening on http://${env.HOST}:${env.PORT}`)
})

