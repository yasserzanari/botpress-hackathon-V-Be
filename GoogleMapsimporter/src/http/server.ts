import '../lib/loadDotenv.js'

import express from 'express'

import { executeImportGoogleMapsBusinessWorkflow } from '../botpress/workflows/importGoogleMapsBusiness.js'
import { assertGoogleMapsApiKeyPresent, fetchPlacePhotoBytes } from '../services/googleMapsService.js'

const port = Number(process.env.IMPORTER_HTTP_PORT || 8810)
const publicBaseUrl =
  process.env.IMPORTER_PUBLIC_BASE_URL?.replace(/\/+$/, '') || `http://127.0.0.1:${port}`

const app = express()
app.use(express.json({ limit: '2mb' }))

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'google-maps-importer' })
})

app.get('/api/google-photo', async (req, res) => {
  try {
    assertGoogleMapsApiKeyPresent()
  } catch {
    res.status(500).type('application/json').send(JSON.stringify({
      error: 'MISSING_GOOGLE_MAPS_API_KEY',
      message: 'GOOGLE_MAPS_API_KEY environment variable is missing.',
    }))
    return
  }

  const ref = typeof req.query.ref === 'string' ? req.query.ref : ''
  if (!ref.trim()) {
    res.status(400).type('application/json').send(JSON.stringify({ error: 'INVALID_REQUEST', message: 'Missing ref.' }))
    return
  }

  try {
    const { buffer, contentType } = await fetchPlacePhotoBytes(ref.trim(), 1200)
    res.setHeader('Content-Type', contentType)
    res.setHeader('Cache-Control', 'public, max-age=86400')
    res.send(buffer)
  } catch {
    res.status(502).type('application/json').send(JSON.stringify({
      error: 'GOOGLE_MAPS_API_ERROR',
      message: 'Google Maps API request failed.',
    }))
  }
})

app.post('/api/import-google-business', async (req, res) => {
  const result = await executeImportGoogleMapsBusinessWorkflow(req.body ?? {}, { publicBaseUrl })

  if (!result.ok) {
    const status =
      result.body.error === 'MISSING_GOOGLE_MAPS_API_KEY'
        ? 500
        : result.body.error === 'INVALID_INPUT'
          ? 400
          : result.body.error === 'MULTIPLE_MATCHES'
            ? 409
            : result.body.error === 'BUSINESS_NOT_FOUND'
              ? 404
              : result.body.error === 'GOOGLE_MAPS_API_ERROR'
                ? 502
                : 500

    res.status(status).type('application/json').send(JSON.stringify(result.body))
    return
  }

  res.status(200).type('application/json').send(JSON.stringify(result.campaign))
})

app.listen(port, '127.0.0.1', () => {
  // eslint-disable-next-line no-console
  console.log(`Google Maps importer http://127.0.0.1:${port}`)
})
