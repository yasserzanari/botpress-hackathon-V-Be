import { buildPhotoProxyUrl } from '../../services/photoProxy.js'
import type { ImportCtx } from '../importCtx.js'

function inferPhotoNotes(types: string[] | undefined): string {
  const t = types ?? []
  const parts: string[] = []
  if (t.some((x) => ['restaurant', 'meal_takeaway', 'food'].includes(x))) parts.push('Photos probablement orientées nourriture et intérieur.')
  if (t.includes('store') || t.includes('clothing_store')) parts.push('Visuels produits et présentoirs probables.')
  if (t.includes('gym')) parts.push('Photos équipement et espaces entraînement probables.')
  if (t.includes('beauty_salon') || t.includes('hair_care')) parts.push('Photos services et résultats probables.')
  if (!parts.length) parts.push('Photos issues de Google Maps (lieu / vitrine / ambiance générale).')
  return parts.join(' ')
}

export function fetchGooglePlacePhotos(ctx: ImportCtx): void {
  if (!ctx.details) throw new Error('fetchGooglePlaceDetails doit précéder fetchGooglePlacePhotos')

  const photos = [...(ctx.details.photos ?? [])].sort((a, b) => (b.width ?? 0) - (a.width ?? 0))

  const refs = photos.map((p) => p.photo_reference).filter(Boolean)
  const uniqRefs = Array.from(new Set(refs)).slice(0, 8)

  ctx.photoNotes = inferPhotoNotes(ctx.details.types)

  ctx.productImages = uniqRefs.map((ref) => buildPhotoProxyUrl(ctx.publicBaseUrl, ref))

  if (!uniqRefs.length) {
    ctx.photoNotes =
      (ctx.photoNotes ? `${ctx.photoNotes} ` : '') +
      'Aucune photo publique disponible via Places pour cet établissement.'
  }
}
