import fs from 'node:fs/promises'
import path from 'node:path'
import type { WebsiteInput } from '../schemas/websiteInput.js'

export type CopiedAssets = { logo?: string; hero?: string; gallery: string[] }

async function safeCopy(src: string, dest: string) {
  await fs.mkdir(path.dirname(dest), { recursive: true })
  await fs.copyFile(src, dest)
}

function isRemotePath(p: string) {
  return /^https?:\/\//i.test(p.trim())
}

function isDataUrl(p: string) {
  return p.trim().startsWith('data:')
}

function sanitizeBasename(file: string) {
  return path.basename(file).replaceAll(' ', '-')
}

async function downloadToFile(url: string, dest: string) {
  await fs.mkdir(path.dirname(dest), { recursive: true })

  const res = await fetch(url, {
    redirect: 'follow',
    headers: {
      // Wikimedia peut bloquer les clients sans UA identifiable.
      'User-Agent': 'WebsiteGenerator/0.1 (+https://example.invalid)',
      Accept: 'image/*,*/*;q=0.8',
    },
  })
  if (!res.ok) throw new Error(`Échec téléchargement (${res.status}) pour ${url}`)

  const ct = res.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()
  let extGuess = ''
  if (ct === 'image/svg+xml') extGuess = '.svg'
  else if (ct === 'image/jpeg' || ct === 'image/jpg') extGuess = '.jpg'
  else if (ct === 'image/png') extGuess = '.png'
  else if (ct === 'image/webp') extGuess = '.webp'
  else if (ct === 'image/gif') extGuess = '.gif'

  let finalDest = dest
  if (!path.extname(dest) && extGuess) finalDest = `${dest}${extGuess}`

  const buf = Buffer.from(await res.arrayBuffer())
  await fs.writeFile(finalDest, buf)
}

async function writeDataUrlAsset(dataUrl: string, dest: string) {
  const m = /^data:([^;,]+)(?:;[^;,]*)*;base64,(.+)$/i.exec(dataUrl.trim())
  if (!m) throw new Error('Data URL invalide pour asset')

  const mime = m[1].trim().toLowerCase()
  let extGuess = ''
  if (mime === 'image/svg+xml') extGuess = '.svg'
  else if (mime === 'image/jpeg' || mime === 'image/jpg') extGuess = '.jpg'
  else if (mime === 'image/png') extGuess = '.png'
  else if (mime === 'image/webp') extGuess = '.webp'
  else if (mime === 'image/gif') extGuess = '.gif'

  let finalDest = dest
  if (!path.extname(dest) && extGuess) finalDest = `${dest}${extGuess}`

  const buf = Buffer.from(m[2], 'base64')
  await fs.mkdir(path.dirname(finalDest), { recursive: true })
  await fs.writeFile(finalDest, buf)
}

async function copyOrFetch(src: string, dest: string) {
  const t = src.trim()
  if (t.startsWith('data:')) return await writeDataUrlAsset(t, dest)
  if (isRemotePath(t)) return await downloadToFile(t, dest)
  await safeCopy(t, dest)
}

function remoteBasename(urlStr: string) {
  try {
    const u = new URL(urlStr.trim())
    const base = decodeURIComponent(path.basename(u.pathname))
    return base || `download-${Date.now()}`
  } catch {
    return `download-${Date.now()}`
  }
}

function localBasename(filePath: string) {
  return sanitizeBasename(filePath)
}

export async function copyAssetsToProject(input: WebsiteInput, projectAssetsDir: string): Promise<{ copied: CopiedAssets; rewriteMap: Map<string, string> }> {
  const rewriteMap = new Map<string, string>()
  const copied: CopiedAssets = { gallery: [] }

  if (input.assets.logo?.path) {
    const src = input.assets.logo.path
    const fn = `logo-${
      isDataUrl(src)
        ? `inline-${Date.now()}`
        : isRemotePath(src)
          ? sanitizeBasename(remoteBasename(src))
          : localBasename(src)
    }`
    const dest = path.join(projectAssetsDir, fn)
    await copyOrFetch(src, dest)
    const actualFileName = sanitizeBasename(await pickExistingAssetFile(projectAssetsDir, fn))
    const rel = `assets/${actualFileName}`
    copied.logo = rel
    rewriteMap.set(src, rel)
  }

  if (input.assets.hero?.path) {
    const src = input.assets.hero.path
    const fn = `hero-${
      isDataUrl(src)
        ? `inline-${Date.now()}`
        : isRemotePath(src)
          ? sanitizeBasename(remoteBasename(src))
          : localBasename(src)
    }`
    const dest = path.join(projectAssetsDir, fn)
    await copyOrFetch(src, dest)
    const actualFileName = sanitizeBasename(await pickExistingAssetFile(projectAssetsDir, fn))
    const rel = `assets/${actualFileName}`
    copied.hero = rel
    rewriteMap.set(src, rel)
  }

  const gallery = (input.assets.gallery ?? []).slice(0, 12)
  for (const g of gallery) {
    const src = g.path
    const fn = `gallery-${
      isDataUrl(src)
        ? `inline-${Date.now()}-${copied.gallery.length}`
        : isRemotePath(src)
          ? sanitizeBasename(remoteBasename(src))
          : localBasename(src)
    }`
    const dest = path.join(projectAssetsDir, fn)
    await copyOrFetch(src, dest)
    const actualFileName = sanitizeBasename(await pickExistingAssetFile(projectAssetsDir, fn))
    const rel = `assets/${actualFileName}`
    copied.gallery.push(rel)
    rewriteMap.set(src, rel)
  }

  return { copied, rewriteMap }
}

async function pickExistingAssetFile(assetsDir: string, preferredBaseName: string) {
  const preferredPath = path.join(assetsDir, preferredBaseName)
  try {
    await fs.access(preferredPath)
    return preferredBaseName
  } catch {
    // remote downloads may append extension if missing in URL basename
    const files = await fs.readdir(assetsDir)
    const stem = preferredBaseName.replace(/\.[^/.]+$/, '')
    const candidates = files.filter((f) => f === preferredBaseName || f.startsWith(`${stem}.`))
    if (candidates.length === 0) return preferredBaseName

    const ranked = await Promise.all(
      candidates.map(async (f) => {
        const p = path.join(assetsDir, f)
        const st = await fs.stat(p)
        return { f, mtime: st.mtimeMs }
      })
    )
    ranked.sort((a, b) => b.mtime - a.mtime)
    return ranked[0]!.f
  }
}

export function rewriteHtmlAssetPaths(html: string, rewriteMap: Map<string, string>) {
  let out = html
  for (const [from, to] of rewriteMap) {
    out = out.split(from).join(to)
  }
  return out
}

