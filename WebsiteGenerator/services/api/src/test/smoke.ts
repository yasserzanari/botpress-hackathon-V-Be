import request from 'supertest'
import express from 'express'
import cors from 'cors'
import morgan from 'morgan'
import path from 'node:path'
import fs from 'node:fs/promises'
import { spawn, type ChildProcess } from 'node:child_process'

import { QualityReportSchema } from '@website-generator/adk'

import { makeGenerateRoute } from '../routes/generate.js'
import { makePreviewRoute } from '../routes/preview.js'
import { makeDownloadRoute } from '../routes/download.js'

async function sleep(ms: number) {
  await new Promise((r) => setTimeout(r, ms))
}

async function waitBridgeHealthy(url: string, maxMs = 20000) {
  const start = Date.now()
  while (Date.now() - start < maxMs) {
    try {
      const r = await fetch(url)
      if (r.ok) return
    } catch {
      /* retry */
    }
    await sleep(250)
  }
  throw new Error(`Bridge health timeout: ${url}`)
}

async function main() {
  const generatedSitesRoot = path.resolve(process.cwd(), '../../generated-sites')
  await fs.mkdir(generatedSitesRoot, { recursive: true })

  let bridge: ChildProcess | undefined

  if (process.env.SMOKE_USE_BRIDGE === '1') {
    const port = process.env.SMOKE_BRIDGE_PORT || '8799'
    process.env.BOTPRESS_BRIDGE_URL = `http://127.0.0.1:${port}`
    if (!process.env.WEBSITE_GEN_AGENT_SKIP_LLM) {
      process.env.WEBSITE_GEN_AGENT_SKIP_LLM = '1'
    }

    const bridgeJs = path.resolve(process.cwd(), '../botpress-agent/dist/bundle/server.cjs')
    bridge = spawn(process.execPath, [bridgeJs], {
      env: {
        ...process.env,
        BOTPRESS_BRIDGE_PORT: port,
        GENERATED_SITES_ROOT: generatedSitesRoot,
      },
      stdio: process.env.SMOKE_BRIDGE_DEBUG === '1' ? 'inherit' : 'ignore',
    })

    bridge.once('exit', (code, signal) => {
      if (code !== null && code !== 0 && process.env.SMOKE_BRIDGE_DEBUG === '1') {
        // eslint-disable-next-line no-console
        console.warn('[smoke] bridge process exited', { code, signal })
      }
    })

    await waitBridgeHealthy(`http://127.0.0.1:${port}/health`)
  }

  try {
    const app = express()
    app.use(cors())
    app.use(morgan('tiny'))
    app.use(express.json({ limit: '50mb' }))

    const env = {
      PORT: 8080,
      GENERATED_SITES_ROOT: generatedSitesRoot,
      MAX_FIX_ITERATIONS: 3,
      BOTPRESS_BRIDGE_URL: process.env.BOTPRESS_BRIDGE_URL,
      BOTPRESS_BRIDGE_TIMEOUT_MS: Number(process.env.BOTPRESS_BRIDGE_TIMEOUT_MS || 120_000),
    }

    app.post('/api/generate-website', makeGenerateRoute(env as any))
    app.get('/preview/:projectId', makePreviewRoute(env as any))
    app.get('/download/:projectId', makeDownloadRoute(env as any))

    const sampleAssetsRoot = path.resolve(process.cwd(), '../../sample-assets')
    const payload =
      process.env.SMOKE_REMOTE === '1'
        ? {
            business: {
              name: 'Notion',
              tagline: 'Le workspace où équipes et projets avancent ensemble',
              industry: 'Productivité',
              tone: 'premium',
            },
            content: { sections: {} },
            assets: {
              logo: {
                path: 'https://upload.wikimedia.org/wikipedia/commons/e/e9/Notion-logo.svg',
                alt: 'Logo Notion (Wikimedia Commons)',
              },
              hero: {
                path: 'https://upload.wikimedia.org/wikipedia/commons/0/03/Staff_meeting.jpg',
                alt: 'Réunion avec laptops (CC BY 2.0)',
              },
              gallery: [
                {
                  path: 'https://upload.wikimedia.org/wikipedia/commons/1/1b/Working_in_an_office_%284903287151%29.jpg',
                  alt: 'Travail en bureau (domaine public)',
                },
                {
                  path: 'https://upload.wikimedia.org/wikipedia/commons/f/fe/Working_in_an_office_%28St_Stephens%29_%284903289115%29.jpg',
                  alt: 'Travail en bureau (domaine public)',
                },
              ],
            },
          }
        : {
            business: {
              name: 'WebsiteGenerator',
              tagline: 'Une landing page premium qui convertit',
              industry: 'SaaS',
              tone: 'premium',
            },
            content: { sections: {} },
            assets: {
              logo: { path: path.join(sampleAssetsRoot, 'logo.svg'), alt: 'Logo' },
              hero: { path: path.join(sampleAssetsRoot, 'hero.svg'), alt: 'Hero' },
              gallery: [
                { path: path.join(sampleAssetsRoot, 'screen1.svg'), alt: 'Capture 1' },
                { path: path.join(sampleAssetsRoot, 'screen2.svg'), alt: 'Capture 2' },
              ],
            },
          }

    const gen = await request(app).post('/api/generate-website').send(payload).expect(200)
    const { projectId, previewUrl, downloadUrl, files, qualityReport } = gen.body

    if (!projectId || !previewUrl || !downloadUrl) throw new Error('Missing response fields')
    if (!Array.isArray(files) || files.length < 5) throw new Error('Missing files list')
    if (!qualityReport?.designScore) throw new Error('Missing qualityReport')

    const qrParsed = QualityReportSchema.safeParse(qualityReport)
    if (!qrParsed.success) {
      throw new Error(`qualityReport invalide (Zod): ${qrParsed.error.message}`)
    }

    const minDesign = Number(process.env.SMOKE_MIN_DESIGN_SCORE || '75')
    if (qualityReport.designScore < minDesign) {
      throw new Error(`designScore trop bas: ${qualityReport.designScore} < ${minDesign}`)
    }

    const minContent = Number(process.env.SMOKE_MIN_CONTENT_SCORE || '70')
    if (qualityReport.contentScore < minContent) {
      throw new Error(`contentScore trop bas: ${qualityReport.contentScore} < ${minContent}`)
    }

    if (qrParsed.data.projectId !== projectId) {
      throw new Error(`qualityReport.projectId (${qrParsed.data.projectId}) ≠ ${projectId}`)
    }

    const prev = await request(app).get(previewUrl).expect(200)
    if (!String(prev.text).includes('IntersectionObserver')) throw new Error('Missing animations')

    const zip = await request(app).get(downloadUrl).expect(200)
    if (!zip.header['content-type']?.includes('application/zip')) throw new Error('ZIP content-type incorrect')

    // eslint-disable-next-line no-console
    console.log('SMOKE OK', { projectId, scores: qualityReport, bridge: Boolean(process.env.SMOKE_USE_BRIDGE) })
  } finally {
    bridge?.kill()
  }
}

main().catch((e) => {
  // eslint-disable-next-line no-console
  console.error('SMOKE FAIL', e)
  process.exit(1)
})
