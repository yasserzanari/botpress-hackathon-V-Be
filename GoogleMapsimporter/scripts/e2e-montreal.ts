/**
 * Test live contre Places API (legacy). Nécessite GOOGLE_MAPS_API_KEY.
 *
 * Usage (PowerShell) :
 *   $env:GOOGLE_MAPS_API_KEY = "votre_cle"
 *   npm run test:e2e
 *
 * Optionnel : $env:E2E_BUSINESS_INPUT = "Schwartz's Deli Montréal"
 */
import { executeImportGoogleMapsBusinessWorkflow } from '../src/botpress/workflows/importGoogleMapsBusiness.js'
import { CampaignSchema } from '../src/schemas/campaignSchema.js'

async function main(): Promise<void> {
  if (!process.env.GOOGLE_MAPS_API_KEY?.trim()) {
    console.error('GOOGLE_MAPS_API_KEY est requis pour ce test live (Places API classique).')
    process.exitCode = 2
    return
  }

  const port = process.env.IMPORTER_HTTP_PORT || '8810'
  const publicBaseUrl = process.env.IMPORTER_PUBLIC_BASE_URL?.replace(/\/+$/, '') || `http://127.0.0.1:${port}`

  const body = {
    input:
      process.env.E2E_BUSINESS_INPUT?.trim() ||
      'Fairmount Bagel Montréal',
    preferredLanguage: 'fr' as const,
    targetGeoFallback: 'Montréal, Québec, Canada',
    formatHints: ['4:5', '9:16'] as const,
  }

  const res = await executeImportGoogleMapsBusinessWorkflow(body, { publicBaseUrl })

  if (!res.ok) {
    console.error(JSON.stringify(res.body, null, 2))
    process.exitCode = 1
    return
  }

  const validated = CampaignSchema.safeParse(res.campaign)
  if (!validated.success) {
    console.error(validated.error.flatten())
    process.exitCode = 1
    return
  }

  const c = res.campaign
  console.log(
    JSON.stringify(
      {
        ok: true,
        companyName: c.company.companyName,
        targetGeo: c.company.targetGeo,
        objective: c.objective.type,
        language: c.company.language,
        productImages: c.assets.productImages.length,
        ratingNotes: c.assets.freeNotes?.slice(0, 200),
      },
      null,
      2,
    ),
  )
}

main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
