import { CampaignSchema } from '../schemas/campaignSchema.js'
import type { Campaign } from '../types/campaign.js'
import {
  ObjectiveTypeSchema,
  AwarenessSchema,
  AggressivenessSchema,
  ALLOWED_FORMATS,
  CampaignLanguageSchema,
} from '../schemas/campaignSchema.js'

function clampFormats(formats: unknown): Campaign['formats'] {
  const allowed = new Set<string>(ALLOWED_FORMATS)
  const arr = Array.isArray(formats) ? formats : ['4:5', '9:16']
  const picked = arr.filter((x): x is Campaign['formats'][number] => typeof x === 'string' && allowed.has(x as any))
  const uniq = Array.from(new Set(picked))
  if (uniq.length >= 1 && uniq.length <= 4) return uniq as Campaign['formats']
  return ['4:5', '9:16']
}

function padMin(s: string, min: number, filler: string): string {
  const t = String(s ?? '').trim()
  if (t.length >= min) return t
  return (t + ` ${filler}`).trim().slice(0, Math.max(min, filler.length))
}

export function validateCampaignJson(candidate: unknown): Campaign {
  const parsed = CampaignSchema.safeParse(candidate)
  if (parsed.success) return parsed.data

  const base =
    typeof candidate === 'object' && candidate !== null && !Array.isArray(candidate)
      ? (candidate as Record<string, any>)
      : {}

  const company = typeof base.company === 'object' && base.company ? { ...(base.company as any) } : {}
  const objective = typeof base.objective === 'object' && base.objective ? { ...(base.objective as any) } : {}
  const audience = typeof base.audience === 'object' && base.audience ? { ...(base.audience as any) } : {}
  const style = typeof base.style === 'object' && base.style ? { ...(base.style as any) } : {}
  const assets = typeof base.assets === 'object' && base.assets ? { ...(base.assets as any) } : {}

  company.companyName = padMin(String(company.companyName ?? 'Business'), 2, 'Co')
  company.industry = padMin(String(company.industry ?? 'Local'), 2, 'Biz')
  company.shortDescription = padMin(String(company.shortDescription ?? ''), 10, 'Description.')
  company.mainOffer = padMin(String(company.mainOffer ?? 'Services'), 3, 'Offer')
  company.targetGeo = padMin(String(company.targetGeo ?? 'Local'), 2, 'Area')

  const langParsed = CampaignLanguageSchema.safeParse(company.language)
  company.language = langParsed.success ? langParsed.data : 'bilingual'

  const objParsed = ObjectiveTypeSchema.safeParse(objective.type)
  objective.type = objParsed.success ? objParsed.data : 'local_clients'

  audience.idealCustomer = padMin(String(audience.idealCustomer ?? 'Local customers'), 3, 'Clients')
  audience.mainProblem = padMin(String(audience.mainProblem ?? 'Choosing the right provider'), 3, 'Problem')
  audience.mainDesire = padMin(String(audience.mainDesire ?? 'A reliable solution'), 3, 'Desire')
  audience.frequentObjections = padMin(String(audience.frequentObjections ?? 'Price and timing'), 3, 'Objections')

  const awParsed = AwarenessSchema.safeParse(audience.awarenessLevel)
  audience.awarenessLevel = awParsed.success ? awParsed.data : 'warm'

  const tones = Array.isArray(style.desiredTones) ? style.desiredTones.map(String).filter(Boolean) : []
  style.desiredTones = tones.length ? tones : ['professionnel']

  const aggParsed = AggressivenessSchema.safeParse(style.marketingAggressiveness)
  style.marketingAggressiveness = aggParsed.success ? aggParsed.data : 'medium'

  style.visualStyle = padMin(String(style.visualStyle ?? 'Modern authentic visuals'), 3, 'Style')
  style.brandColors = padMin(String(style.brandColors ?? '#111827, #2563eb'), 3, '#111827')

  style.wordsToAvoid = String(style.wordsToAvoid ?? '')
  style.mandatoryWords = String(style.mandatoryWords ?? '')

  const formats = clampFormats(base.formats)

  const imgs = Array.isArray(assets.productImages)
    ? (assets.productImages as unknown[]).map(String).filter((x: string) => x.length > 0)
    : []
  const olds = Array.isArray(assets.oldAds)
    ? (assets.oldAds as unknown[]).map(String).filter((x: string) => x.length > 0)
    : []

  const fixed = {
    company: {
      ...company,
      ...(company.website && String(company.website).trim() ? { website: String(company.website).trim() } : {}),
    },
    objective,
    audience,
    style,
    formats,
    assets: {
      productImages: imgs,
      ...(assets.logo && String(assets.logo).trim() ? { logo: String(assets.logo).trim() } : {}),
      oldAds: olds,
      ...(assets.freeNotes ? { freeNotes: String(assets.freeNotes) } : {}),
    },
  }

  const again = CampaignSchema.safeParse(fixed)
  if (!again.success) {
    throw new Error(`Campaign validation failed after auto-fix: ${again.error.message}`)
  }
  return again.data
}
