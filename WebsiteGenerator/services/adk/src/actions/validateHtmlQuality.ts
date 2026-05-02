import * as cheerio from 'cheerio'
import type { WebsiteInput } from '../schemas/websiteInput.js'

export type HtmlValidationResult = {
  errors: string[]
  checks: {
    sections: { pass: boolean; details: string[] }
    images: { pass: boolean; details: string[] }
    responsive: { pass: boolean; details: string[] }
    noLoremIpsum: { pass: boolean; details: string[] }
    animations: { pass: boolean; details: string[] }
    ctas: { pass: boolean; details: string[] }
  }
  scores: { designScore: number; contentScore: number; responsiveScore: number }
}

const REQUIRED_SECTIONS = ['navbar', 'hero', 'benefits', 'product', 'gallery', 'testimonials', 'cta', 'footer'] as const

function scoreFromPassRate(passes: number, total: number, bonus = 0) {
  const base = Math.round((passes / Math.max(1, total)) * 90) + bonus
  return Math.max(0, Math.min(100, base))
}

export function validateHtmlQuality(html: string, input: WebsiteInput): HtmlValidationResult {
  const $ = cheerio.load(html)
  const errors: string[] = []

  // Sections
  const missingSections: string[] = []
  for (const s of REQUIRED_SECTIONS) {
    if ($(`[data-section="${s}"]`).length === 0) missingSections.push(s)
  }
  const sectionsPass = missingSections.length === 0
  if (!sectionsPass) errors.push(`Sections manquantes: ${missingSections.join(', ')}`)

  // Images usage
  const usedLogo = $(`img[data-asset="logo"]`).length > 0 || $(`[data-asset="logo"]`).length > 0
  const usedHero = $(`[data-asset="hero"]`).length > 0
  const usedGallery = $(`img[data-asset="gallery"]`).length > 0

  const imageIssues: string[] = []
  // Les assets sont copiés dans `assets/` puis les chemins sont réécrits:
  // la validation doit vérifier l'usage visuel (data-asset), pas les chemins source.
  if (input.assets.logo?.path && !usedLogo) imageIssues.push('Logo non utilisé')
  if (input.assets.hero?.path && !usedHero) imageIssues.push('Hero image non utilisée')
  if ((input.assets.gallery?.length ?? 0) > 0 && !usedGallery) imageIssues.push('Galerie non utilisée')

  const imagesPass = usedLogo && usedHero && (input.assets.gallery?.length ? usedGallery : true) && imageIssues.length === 0
  if (!imagesPass) errors.push(...(imageIssues.length ? imageIssues : ['Images insuffisamment utilisées']))

  // Responsive (Tailwind breakpoints)
  const classAttrs = $('[class]')
    .map((_, el) => $(el).attr('class') || '')
    .get()
    .join(' ')
  const hasBreakpoints = /\b(sm:|md:|lg:|xl:)/.test(classAttrs)
  const responsivePass = hasBreakpoints
  if (!responsivePass) errors.push('Responsive faible: pas de classes sm:/md:/lg: détectées')

  // No lorem ipsum
  const bodyText = $('body').text().toLowerCase()
  const hasLorem = /\blorem\b|\bipsum\b/.test(bodyText)
  const loremPass = !hasLorem
  if (!loremPass) errors.push('Texte interdit détecté: lorem ipsum')

  // Animations
  const hasIO = html.includes('IntersectionObserver')
  const hasRevealCss = html.includes('.reveal') && html.includes('is-visible')
  const animationsPass = hasIO && hasRevealCss
  if (!animationsPass) errors.push('Animations manquantes (IntersectionObserver / reveal)')

  // CTAs
  const ctaCount = $('[data-cta]').length + $('a[href*="#cta"]').length
  const ctasPass = ctaCount >= 2
  if (!ctasPass) errors.push('CTA insuffisants: il faut au moins 2 CTA')

  // Scores (heuristiques simples)
  const passCount = [
    sectionsPass,
    imagesPass,
    responsivePass,
    loremPass,
    animationsPass,
    ctasPass,
  ].filter(Boolean).length

  const designScore = scoreFromPassRate(passCount, 6, html.includes('backdrop-blur') ? 6 : 0)
  const contentScore = scoreFromPassRate([loremPass, ctasPass, sectionsPass].filter(Boolean).length, 3, 5)
  const responsiveScore = scoreFromPassRate(responsivePass ? 1 : 0, 1, 10)

  return {
    errors,
    checks: {
      sections: { pass: sectionsPass, details: sectionsPass ? [] : missingSections.map((s) => `Missing: ${s}`) },
      images: { pass: imagesPass, details: imagesPass ? [] : imageIssues },
      responsive: { pass: responsivePass, details: responsivePass ? [] : ['Aucune classe sm:/md:/lg:/xl:'] },
      noLoremIpsum: { pass: loremPass, details: loremPass ? [] : ['lorem ipsum détecté'] },
      animations: { pass: animationsPass, details: animationsPass ? [] : ['IntersectionObserver/reveal manquant'] },
      ctas: { pass: ctasPass, details: ctasPass ? [] : [`CTA détectés: ${ctaCount}`] },
    },
    scores: { designScore, contentScore, responsiveScore },
  }
}

