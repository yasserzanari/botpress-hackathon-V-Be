import type { BusinessImportInput } from '../schemas/businessImportInputSchema.js'
import type { Campaign, ObjectiveType } from '../types/campaign.js'
import type { PlaceDetails, ReviewAnalysis } from '../types/googleMaps.js'
import { ObjectiveTypeSchema, ALLOWED_FORMATS } from '../schemas/campaignSchema.js'

function inferLanguage(preferred: BusinessImportInput['preferredLanguage'], address: string): Campaign['company']['language'] {
  if (preferred) return preferred
  const a = address.toLowerCase()
  if (
    a.includes('qc') ||
    a.includes('québec') ||
    a.includes('quebec') ||
    a.includes('montréal') ||
    a.includes('montreal') ||
    a.includes('france')
  )
    return 'fr'
  if (a.includes('usa') || a.includes('united states') || a.includes('u.k.') || a.includes('uk')) return 'en'
  if (a.includes('canada') && !a.includes('qc') && !a.includes('quebec')) return 'bilingual'
  return 'bilingual'
}

function mapIndustry(types: string[] | undefined, lang: Campaign['company']['language']): string {
  const t = types ?? []
  const pick = (fr: string, en: string) => (lang === 'en' ? en : fr)

  const chain: Array<{ keys: string[]; labelFr: string; labelEn: string }> = [
    { keys: ['restaurant'], labelFr: 'Restaurant', labelEn: 'Restaurant' },
    { keys: ['cafe', 'coffee_shop'], labelFr: 'Café', labelEn: 'Cafe' },
    { keys: ['gym', 'health'], labelFr: 'Salle de sport', labelEn: 'Gym' },
    { keys: ['beauty_salon'], labelFr: 'Salon de beauté', labelEn: 'Beauty salon' },
    { keys: ['hair_care'], labelFr: 'Salon de coiffure', labelEn: 'Hair salon' },
    { keys: ['dentist'], labelFr: 'Clinique dentaire', labelEn: 'Dental clinic' },
    { keys: ['car_repair'], labelFr: 'Garage automobile', labelEn: 'Auto repair shop' },
    { keys: ['real_estate_agency'], labelFr: 'Agence immobilière', labelEn: 'Real estate agency' },
    { keys: ['clothing_store'], labelFr: 'Boutique de vêtements', labelEn: 'Clothing store' },
    { keys: ['bakery'], labelFr: 'Boulangerie', labelEn: 'Bakery' },
    { keys: ['bar'], labelFr: 'Bar', labelEn: 'Bar' },
    { keys: ['lodging'], labelFr: 'Hébergement', labelEn: 'Lodging' },
    { keys: ['store'], labelFr: 'Commerce de détail', labelEn: 'Retail store' },
  ]

  for (const row of chain) {
    if (row.keys.some((k) => t.includes(k))) return pick(row.labelFr, row.labelEn)
  }
  return lang === 'en' ? 'Local business' : 'Commerce local'
}

function mapMainOffer(types: string[] | undefined, lang: Campaign['company']['language']): string {
  const industryTypes = types ?? []
  const pick = (fr: string, en: string) => (lang === 'en' ? en : fr)
  if (industryTypes.includes('restaurant')) return pick('Repas sur place, commandes et réservations', 'Dine-in, takeout and reservations')
  if (industryTypes.includes('cafe') || industryTypes.includes('coffee_shop'))
    return pick('Cafés, boissons et collations', 'Coffee, drinks and snacks')
  if (industryTypes.includes('gym')) return pick('Abonnements et entraînements personnalisés', 'Memberships and personal training')
  if (industryTypes.some((x) => ['beauty_salon', 'hair_care', 'spa'].includes(x)))
    return pick('Services beauté et rendez-vous personnalisés', 'Beauty services and personalized appointments')
  if (industryTypes.includes('lodging')) return pick('Séjours et réservations', 'Stays and bookings')
  return pick('Services locaux et accompagnement client', 'Local services and customer support')
}

function priceRangeFromLevel(level: number | undefined): string | undefined {
  if (level === undefined || level === null) return undefined
  if (level <= 0) return 'Non spécifié'
  if (level === 1) return '$'
  if (level === 2) return '$$'
  if (level === 3) return '$$$'
  return '$$$$'
}

function buildTargetGeo(details: PlaceDetails): string {
  const formatted = details.formatted_address?.trim()
  if (formatted) return formatted

  const comps = details.address_components ?? []
  const locality = comps.find((c) => c.types.includes('locality'))?.long_name
  const admin = comps.find((c) => c.types.includes('administrative_area_level_1'))?.long_name
  const country = comps.find((c) => c.types.includes('country'))?.long_name
  const parts = [locality, admin, country].filter(Boolean)
  return parts.join(', ') || 'Unknown location'
}

function inferObjective(types: string[] | undefined, hint?: string): ObjectiveType {
  if (hint) {
    const safe = ObjectiveTypeSchema.safeParse(hint)
    if (safe.success) return safe.data
  }

  const t = types ?? []
  if (t.some((x) => ['shopping_mall', 'clothing_store', 'bakery', 'restaurant', 'cafe'].includes(x))) return 'sell_direct'
  if (t.some((x) => ['lawyer', 'accounting', 'insurance_agency', 'real_estate_agency'].includes(x))) return 'generate_leads'
  if (t.includes('lodging')) return 'brand_awareness'
  return 'local_clients'
}

function inferAwareness(details: PlaceDetails): Campaign['audience']['awarenessLevel'] {
  const n = details.user_ratings_total ?? 0
  const r = details.rating ?? 0
  if (n >= 200 && r >= 4.3) return 'hot'
  if (n <= 25 || r <= 3.8) return 'cold'
  return 'warm'
}

function inferAggressiveness(types: string[] | undefined): Campaign['style']['marketingAggressiveness'] {
  const t = types ?? []
  if (t.some((x) => ['doctor', 'dentist', 'physiotherapist', 'spa'].includes(x))) return 'soft'
  if (t.some((x) => ['gym', 'night_club', 'bar'].includes(x))) return 'strong'
  return 'medium'
}

function brandPalette(types: string[] | undefined, lang: Campaign['company']['language']): string {
  const t = types ?? []
  if (t.includes('restaurant')) return '#1f2937, #f97316, #fff7ed'
  if (t.includes('cafe') || t.includes('coffee_shop')) return '#3b2f2f, #d6a85c, #f8f1e7'
  if (t.includes('gym')) return '#111827, #ef4444, #f9fafb'
  if (t.some((x) => ['beauty_salon', 'hair_care', 'spa'].includes(x))) return '#7c3aed, #f5d0fe, #ffffff'
  if (t.some((x) => ['bakery', 'cafe'].includes(x))) return '#78350f, #fde68a, #fffbeb'
  return lang === 'en' ? '#111827, #22c55e, #f9fafb' : '#111827, #2563eb, #f9fafb'
}

function visualStyleFrom(types: string[] | undefined, lang: Campaign['company']['language']): string {
  const t = types ?? []
  if (t.includes('restaurant'))
    return lang === 'en'
      ? 'Natural food-forward photography, warm lighting and authentic venue vibes.'
      : 'Photos naturelles des plats, lumière chaleureuse et ambiance authentique du lieu.'
  if (t.includes('gym'))
    return lang === 'en'
      ? 'High-contrast energetic visuals highlighting equipment and motivation.'
      : 'Visuels dynamiques contrastés mettant en avant équipement et énergie.'
  return lang === 'en'
    ? 'Authentic local visuals with clean hierarchy and approachable polish.'
    : 'Images authentiques du lieu, hiérarchie claire et rendu professionnel accessible.'
}

function normalizeFormats(hints?: BusinessImportInput['formatHints']): Campaign['formats'] {
  const allowed = new Set<string>(ALLOWED_FORMATS)
  const base = (hints && hints.length ? hints : ['4:5', '9:16']).filter((x) => allowed.has(x))
  const uniq = Array.from(new Set(base))
  if (uniq.length >= 1 && uniq.length <= 4) return uniq as Campaign['formats']
  return ['4:5', '9:16']
}

export function mapGooglePlaceToCampaign(args: {
  details: PlaceDetails
  analysis: ReviewAnalysis
  input: BusinessImportInput
  productImages: string[]
  photoNotes?: string
}): Campaign {
  const { details, analysis, input, productImages } = args
  const lang = inferLanguage(input.preferredLanguage, `${details.formatted_address ?? ''}`)
  const geo = buildTargetGeo(details)
  const types = details.types ?? []
  const industry = mapIndustry(types, lang)
  const editorial = details.editorial_summary?.overview?.trim()

  const shortParts = [
    `${details.name} — ${industry}`,
    geo ? `(${geo})` : '',
    editorial ? editorial.slice(0, 140) : '',
    analysis.strengthsSummary,
  ].filter(Boolean)

  let shortDescription = shortParts.join(' ').replace(/\s+/g, ' ').trim()
  if (shortDescription.length < 10) {
    shortDescription =
      lang === 'en'
        ? `${details.name} is a local business serving its neighborhood with practical offers and steady demand.`
        : `${details.name} est un commerce local qui dessert sa zone avec une offre concrète et une demande régulière.`
  }

  const objectiveType = inferObjective(types, input.objectiveHint)

  const idealCustomer =
    lang === 'en'
      ? `${analysis.audienceHints} Interested shoppers near ${geo}.`
      : `${analysis.audienceHints} Clientèle à proximité de ${geo}.`

  const mainProblem =
    lang === 'en'
      ? 'Choosing a trustworthy nearby option without unpleasant surprises.'
      : 'Choisir une option locale fiable sans mauvaises surprises.'

  const tones = [...analysis.toneHints].slice(0, 5)
  if (tones.length < 1) tones.push(lang === 'en' ? 'professional' : 'professionnel')

  const rating = details.rating ?? null
  const total = details.user_ratings_total ?? null

  const freeNotesParts = [
    'Imported from Google Maps.',
    rating != null && total != null ? `Rating: ${rating}/5 from ${total} reviews.` : rating != null ? `Rating: ${rating}/5.` : '',
    `Strengths (themes): ${analysis.strengthsSummary}`,
    `Weaknesses (themes): ${analysis.weaknessesSummary}`,
    args.photoNotes ? args.photoNotes : '',
  ].filter(Boolean)

  const campaign: Campaign = {
    company: {
      companyName: details.name,
      ...(details.website && /^https?:\/\//i.test(details.website) ? { website: details.website } : {}),
      industry,
      shortDescription,
      mainOffer: mapMainOffer(types, lang),
      ...(priceRangeFromLevel(details.price_level) ? { priceRange: priceRangeFromLevel(details.price_level) } : {}),
      targetGeo: geo,
      language: lang,
    },
    objective: {
      type: objectiveType,
    },
    audience: {
      idealCustomer,
      mainProblem,
      mainDesire: analysis.mainDesire,
      frequentObjections: analysis.frequentObjections,
      awarenessLevel: inferAwareness(details),
    },
    style: {
      desiredTones: tones,
      marketingAggressiveness: inferAggressiveness(types),
      visualStyle: visualStyleFrom(types, lang),
      brandColors: brandPalette(types, lang),
      wordsToAvoid: '',
      mandatoryWords: details.name,
    },
    formats: normalizeFormats(input.formatHints),
    assets: {
      productImages,
      oldAds: [],
      freeNotes: freeNotesParts.join(' '),
    },
  }

  return campaign
}
