import { describe, it, expect } from 'vitest'

import { executeImportGoogleMapsBusinessWorkflow } from './botpress/workflows/importGoogleMapsBusiness.js'
import { extractPlaceIdFromGoogleMapsInput } from './botpress/tools/parseUserBusinessInput.js'
import { CampaignSchema } from './schemas/campaignSchema.js'

describe('parse URL (sans réseau)', () => {
  it('extrait query_place_id', () => {
    const id = extractPlaceIdFromGoogleMapsInput(
      'https://www.google.com/maps/search/?api=1&query_place_id=ChIJabcdefghijk',
    )
    expect(id).toBe('ChIJabcdefghijk')
  })

  it('extrait place_id dans une chaîne brute', () => {
    expect(extractPlaceIdFromGoogleMapsInput('ChIJabcdefghijklmnopQR')).toBe('ChIJabcdefghijklmnopQR')
  })
})

/** Tests réels Places API (legacy). Aucun mock fetch — nécessite GOOGLE_MAPS_API_KEY et le réseau. */
const liveKey = typeof process.env.GOOGLE_MAPS_API_KEY === 'string' && process.env.GOOGLE_MAPS_API_KEY.trim().length > 0

describe.skipIf(!liveKey)('Places API réelle — Montréal', () => {
  const publicBaseUrl =
    typeof process.env.IMPORTER_PUBLIC_BASE_URL === 'string'
      ? process.env.IMPORTER_PUBLIC_BASE_URL.replace(/\/+$/, '')
      : 'http://127.0.0.1:8810'

  it(
    'import Fairmount Bagel (nom + contexte) → campagne Zod valide',
    async () => {
      const input =
        typeof process.env.E2E_BUSINESS_INPUT === 'string' && process.env.E2E_BUSINESS_INPUT.trim()
          ? process.env.E2E_BUSINESS_INPUT.trim()
          : 'Fairmount Bagel'

      const res = await executeImportGoogleMapsBusinessWorkflow(
        {
          input,
          preferredLanguage: 'fr',
          targetGeoFallback: 'Montréal, Québec, Canada',
          formatHints: ['4:5', '9:16'],
        },
        { publicBaseUrl },
      )

      if (!res.ok) {
        throw new Error(`Workflow échoué (Places réel): ${JSON.stringify(res.body)}`)
      }

      expect(res.campaign.company.companyName.length).toBeGreaterThan(1)
      expect(res.campaign.company.targetGeo.toLowerCase()).toMatch(/montr|montreal/)
      if (res.campaign.assets.productImages.length > 0) {
        expect(res.campaign.assets.productImages.every((u) => u.includes('/api/google-photo?ref='))).toBe(true)
      }

      const validated = CampaignSchema.safeParse(res.campaign)
      expect(validated.success).toBe(true)
    },
    90_000,
  )
})
