import { analyzeReviews as analyzeReviewsSvc } from '../../services/reviewAnalyzer.js'
import type { ImportCtx } from '../importCtx.js'

export function analyzeReviews(ctx: ImportCtx): void {
  if (!ctx.details) throw new Error('fetchGooglePlaceDetails doit précéder analyzeReviews')

  const lang =
    ctx.input.preferredLanguage ??
    ((): 'fr' | 'en' | 'bilingual' => {
      const a = (ctx.details!.formatted_address ?? '').toLowerCase()
      if (a.includes('qc') || a.includes('quebec') || a.includes('montréal') || a.includes('montreal') || a.includes('france'))
        return 'fr'
      if (a.includes('usa') || a.includes('united kingdom')) return 'en'
      return 'bilingual'
    })()

  ctx.reviewAnalysis = analyzeReviewsSvc(ctx.details.reviews, lang)
}
