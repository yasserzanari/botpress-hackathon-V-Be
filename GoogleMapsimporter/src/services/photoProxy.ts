export function buildPhotoProxyUrl(publicBaseUrl: string, photoReference: string): string {
  const base = publicBaseUrl.replace(/\/+$/, '')
  return `${base}/api/google-photo?ref=${encodeURIComponent(photoReference)}`
}
