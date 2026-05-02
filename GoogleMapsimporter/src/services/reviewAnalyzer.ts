import type { GoogleReview, ReviewAnalysis } from '../types/googleMaps.js'

const POSITIVE_FR = [
  'super',
  'excellent',
  'génial',
  'géniale',
  'parfait',
  'parfaite',
  'aimé',
  'adoré',
  'merveilleux',
  'qualité',
  'service',
  'rapide',
  'sympa',
  'accueil',
  'ambiance',
  'délicieux',
  'recommand',
]

const POSITIVE_EN = [
  'great',
  'excellent',
  'amazing',
  'perfect',
  'love',
  'loved',
  'friendly',
  'fast',
  'quality',
  'atmosphere',
  'recommend',
  'awesome',
]

const NEGATIVE_FR = [
  'mauvais',
  'nul',
  'cher',
  'attente',
  'long',
  'sale',
  'froid',
  'insatisfait',
  'problème',
  'erreur',
  'stationnement',
  'bruyant',
]

const NEGATIVE_EN = [
  'bad',
  'worst',
  'slow',
  'expensive',
  'wait',
  'rude',
  'dirty',
  'cold food',
  'disappointed',
  'problem',
  'noise',
]

function normalizeText(r: GoogleReview): string {
  return String(r.text ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

function scoreKeywords(text: string, keys: string[]): number {
  let s = 0
  for (const k of keys) if (text.includes(k)) s += 1
  return s
}

function uniq(items: string[], limit: number): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const x of items) {
    const k = x.trim().toLowerCase()
    if (!k || seen.has(k)) continue
    seen.add(k)
    out.push(x.trim())
    if (out.length >= limit) break
  }
  return out
}

export function analyzeReviews(reviews: GoogleReview[] | undefined, lang: 'fr' | 'en' | 'bilingual'): ReviewAnalysis {
  const list = Array.isArray(reviews) ? reviews.filter((r) => String(r.text ?? '').trim().length > 0) : []

  if (list.length === 0) {
    return {
      strengthsSummary: 'Les clients mentionnent rarement des points forts précis dans les données disponibles.',
      weaknessesSummary: 'Peu de retours textuels exploitables dans cet échantillon.',
      mainDesire: 'Une expérience simple, fiable et agréable.',
      frequentObjections: 'Prix, disponibilité ou délais.',
      toneHints: lang === 'en' ? ['professional', 'welcoming'] : ['professionnel', 'accueillant'],
      audienceHints: lang === 'en' ? 'Local customers seeking reliability.' : 'Clients locaux recherchant fiabilité.',
      positioningHints: lang === 'en' ? 'balanced local offering' : 'offre locale équilibrée',
      keywords: [],
    }
  }

  let posScore = 0
  let negScore = 0
  const keywordHits: string[] = []

  for (const r of list) {
    const t = normalizeText(r)
    const pos =
      scoreKeywords(t, lang === 'en' ? POSITIVE_EN : POSITIVE_FR) +
      (lang === 'bilingual' ? scoreKeywords(t, [...POSITIVE_EN, ...POSITIVE_FR]) : 0)
    const neg =
      scoreKeywords(t, lang === 'en' ? NEGATIVE_EN : NEGATIVE_FR) +
      (lang === 'bilingual' ? scoreKeywords(t, [...NEGATIVE_EN, ...NEGATIVE_FR]) : 0)
    posScore += pos
    negScore += neg

    const words = t.split(/[^a-zàâäéèêëïîôùûç]+/i).filter((w) => w.length >= 5)
    keywordHits.push(...words.slice(0, 8))
  }

  const strengthsSummary =
    posScore >= negScore
      ? lang === 'en'
        ? 'Customers often highlight friendly service, atmosphere and perceived quality.'
        : 'Les clients soulignent souvent le service, l’ambiance et la qualité perçue.'
      : lang === 'en'
        ? 'Reviews show mixed sentiment with some praise for core strengths.'
        : 'Les avis sont mitigés mais mentionnent toutefois des points forts.'

  const weaknessesSummary =
    negScore > 0
      ? lang === 'en'
        ? 'Occasional complaints mention wait times, pricing or consistency.'
        : 'Des doléances ponctuelles évoquent attente, prix ou uniformité du service.'
      : lang === 'en'
        ? 'Few recurring complaints surfaced in this sample.'
        : 'Peu de plaintes récurrentes dans cet échantillon.'

  const mainDesire =
    lang === 'en'
      ? 'A hassle-free visit with dependable quality and friendly staff.'
      : 'Une visite sans friction avec une qualité fiable et un bon accueil.'

  const frequentObjections =
    lang === 'en'
      ? 'Pricing, wait times, parking or availability.'
      : 'Prix, temps d’attente, stationnement ou disponibilité.'

  const toneHints =
    lang === 'en'
      ? uniq(['warm', 'friendly', posScore > negScore ? 'premium-leaning' : 'practical'], 4)
      : uniq(['chaleureux', 'convivial', posScore > negScore ? 'premium' : 'pragmatique'], 4)

  const audienceHints =
    lang === 'en'
      ? 'Nearby residents and visitors prioritizing convenience and experience.'
      : 'Résidents et visiteurs à proximité, sensibles au rapport qualité-expérience.'

  const positioningHints =
    posScore > negScore * 1.25
      ? lang === 'en'
        ? 'quality-forward local favorite'
        : 'valeur locale orientée qualité'
      : lang === 'en'
        ? 'balanced positioning with improvement opportunities'
        : 'positionnement équilibré avec marges de progression'

  return {
    strengthsSummary,
    weaknessesSummary,
    mainDesire,
    frequentObjections,
    toneHints,
    audienceHints,
    positioningHints,
    keywords: uniq(keywordHits, 12),
  }
}
