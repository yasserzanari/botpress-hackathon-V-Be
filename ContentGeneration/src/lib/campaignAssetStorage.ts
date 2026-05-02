import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Express, Request, Response } from "express";
import type { CampaignBrief, CampaignResult, GeneratedImage } from "../types/campaign";
import { CAMPAIGN_ID_RE, campaignProjectDir } from "./storage";

const PKG_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
/** Ancien emplacement (lecture seule pour URLs déjà sauvegardées). */
const LEGACY_CAMPAIGN_IMAGES_ROOT = path.join(PKG_ROOT, "data", "campaign-images");

function extForMime(mime: string): string {
  const m = mime.split(";")[0].trim().toLowerCase();
  if (m === "image/jpeg" || m === "image/jpg") return ".jpg";
  if (m === "image/png") return ".png";
  if (m === "image/webp") return ".webp";
  if (m === "image/gif") return ".gif";
  if (m === "image/svg+xml") return ".svg";
  return ".bin";
}

function parseDataUrl(dataUrl: string): { mime: string; buffer: Buffer } | null {
  const m = /^data:([^;,]+)(?:;[^;,]*)*;base64,(.+)$/i.exec(dataUrl.trim());
  if (!m) return null;
  const mime = m[1].trim();
  try {
    return { mime, buffer: Buffer.from(m[2], "base64") };
  } catch {
    return null;
  }
}

/** Base URL vue par WebsiteGenerator (fetch) et le navigateur. Ex. http://192.168.6.248:8787 */
export function getAdforgePublicBase(): string {
  const raw = process.env.ADFORGE_PUBLIC_URL?.trim();
  if (raw) {
    const u = raw.replace(/\/$/, "");
    return u.startsWith("http") ? u : `http://${u}`;
  }
  const port = Number(process.env.PORT || 8787);
  return `http://127.0.0.1:${port}`;
}

export function publicCampaignAssetUrl(campaignId: string, filename: string): string {
  const safe = path.basename(filename);
  return `${getAdforgePublicBase()}/api/campaign-assets/${campaignId}/${safe}`;
}

function campaignAssetsDir(campaignId: string): string {
  return path.join(campaignProjectDir(campaignId), "assets");
}

function isAlreadyBundledAssetUrl(url: string, campaignId: string): boolean {
  const base = getAdforgePublicBase().replace(/\/$/, "");
  return url.startsWith(`${base}/api/campaign-assets/${campaignId}/`);
}

/**
 * Télécharge une image HTTP(S) vers `data/campaigns/<id>/assets/` et renvoie l’URL publique AdForge.
 */
export async function persistRemoteHttpImageIfNeeded(
  imageUrl: string,
  campaignId: string,
  fileStem: string,
): Promise<string> {
  const u = imageUrl.trim();
  if (!u.startsWith("http://") && !u.startsWith("https://")) return u;
  if (isAlreadyBundledAssetUrl(u, campaignId)) return u;

  const controller = new AbortController();
  const kill = setTimeout(() => controller.abort(), 45_000);
  try {
    const res = await fetch(u, { signal: controller.signal, redirect: "follow" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    const ct = (res.headers.get("content-type") ?? "image/jpeg").split(";")[0].trim();
    const ext = extForMime(ct);
    const safeStem = fileStem.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 80) || "remote";
    const filename = `${safeStem}${ext}`;
    const dir = campaignAssetsDir(campaignId);
    await fs.mkdir(dir, { recursive: true });
    const full = path.join(dir, filename);
    await fs.writeFile(full, buf);
    return publicCampaignAssetUrl(campaignId, filename);
  } finally {
    clearTimeout(kill);
  }
}

export async function tryPersistRemoteHttpImage(
  imageUrl: string,
  campaignId: string,
  fileStem: string,
): Promise<string> {
  try {
    return await persistRemoteHttpImageIfNeeded(imageUrl, campaignId, fileStem);
  } catch (e) {
    console.warn("[campaign assets] Téléchargement image distant échoué:", fileStem, e);
    return imageUrl;
  }
}

/**
 * Écrit une data URL sur disque et retourne le nom de fichier (basename) créé.
 */
export async function writeDataUrlToCampaignImage(
  dataUrl: string,
  campaignId: string,
  fileStem: string,
): Promise<string> {
  const parsed = parseDataUrl(dataUrl);
  if (!parsed) {
    throw new Error(`Data URL image invalide (stem=${fileStem})`);
  }
  const ext = extForMime(parsed.mime);
  const safeStem = fileStem.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 80) || "image";
  const filename = `${safeStem}${ext}`;
  const dir = campaignAssetsDir(campaignId);
  await fs.mkdir(dir, { recursive: true });
  const full = path.join(dir, filename);
  await fs.writeFile(full, parsed.buffer);
  return filename;
}

export async function persistOptionalDataUrlAssetsInBrief(
  brief: CampaignBrief,
  campaignId: string,
): Promise<CampaignBrief> {
  const productImages = [...(brief.assets.productImages ?? [])];
  let logo = brief.assets.logo;

  if (typeof logo === "string" && logo.trim().startsWith("data:")) {
    const fn = await writeDataUrlToCampaignImage(logo, campaignId, "logo");
    logo = publicCampaignAssetUrl(campaignId, fn);
  }

  for (let i = 0; i < productImages.length; i++) {
    const cell = productImages[i];
    if (typeof cell === "string" && cell.trim().startsWith("data:")) {
      const fn = await writeDataUrlToCampaignImage(cell, campaignId, `product-${i}`);
      productImages[i] = publicCampaignAssetUrl(campaignId, fn);
    }
  }

  return {
    ...brief,
    assets: {
      ...brief.assets,
      productImages,
      logo,
    },
  };
}

/** Data URL + URLs HTTP externes (ex. mock Picsum) → fichiers sous `assets/`. */
export async function persistAllBriefHttpAndDataAssets(
  brief: CampaignBrief,
  campaignId: string,
): Promise<CampaignBrief> {
  let b = await persistOptionalDataUrlAssetsInBrief(brief, campaignId);
  let logo = b.assets.logo;
  if (typeof logo === "string" && /^https?:\/\//i.test(logo.trim())) {
    logo = await tryPersistRemoteHttpImage(logo, campaignId, "logo");
  }
  const productImages = [...(b.assets.productImages ?? [])];
  for (let i = 0; i < productImages.length; i++) {
    const u = productImages[i];
    if (typeof u === "string" && /^https?:\/\//i.test(u.trim())) {
      productImages[i] = await tryPersistRemoteHttpImage(u, campaignId, `product-${i}`);
    }
  }
  return {
    ...b,
    assets: {
      ...b.assets,
      logo,
      productImages,
    },
  };
}

export async function persistDataUrlGeneratedImages(
  images: GeneratedImage[],
  campaignId: string,
): Promise<GeneratedImage[]> {
  const out: GeneratedImage[] = [];
  for (let i = 0; i < images.length; i++) {
    const g = images[i];
    const u = g.imageUrl?.trim() ?? "";
    if (!u.startsWith("data:")) {
      out.push(g);
      continue;
    }
    const stem = `gen-${g.angleId}-${g.usage}-${i}`;
    const fn = await writeDataUrlToCampaignImage(u, campaignId, stem);
    out.push({ ...g, imageUrl: publicCampaignAssetUrl(campaignId, fn) });
  }
  return out;
}

export async function persistRemoteHttpGeneratedImages(
  images: GeneratedImage[],
  campaignId: string,
): Promise<GeneratedImage[]> {
  const out: GeneratedImage[] = [];
  for (let i = 0; i < images.length; i++) {
    const g = images[i];
    const u = g.imageUrl?.trim() ?? "";
    if (!u.startsWith("http://") && !u.startsWith("https://")) {
      out.push(g);
      continue;
    }
    const stem = `gen-${g.angleId}-${g.usage}-${i}`;
    const next = await tryPersistRemoteHttpImage(u, campaignId, stem);
    out.push({ ...g, imageUrl: next });
  }
  return out;
}

/**
 * Assure visuels + assets brief sur disque (`data/campaigns/<id>/assets/`) avant WebsiteGenerator.
 */
export async function hydrateCampaignResultDataImages(result: CampaignResult): Promise<CampaignResult> {
  const id = result.id;
  if (!CAMPAIGN_ID_RE.test(id)) return result;

  const brief = await persistAllBriefHttpAndDataAssets(result.brief, id);
  let generatedImages = await persistDataUrlGeneratedImages(result.generatedImages, id);
  generatedImages = await persistRemoteHttpGeneratedImages(generatedImages, id);

  return { ...result, brief, generatedImages };
}

const ASSET_FILENAME_RE = /^[a-zA-Z0-9._-]+\.(png|jpe?g|webp|gif|svg|bin)$/i;

async function resolveCampaignAssetFilePath(campaignId: string, filename: string): Promise<string | null> {
  const safeName = path.basename(filename);
  const nested = path.resolve(path.join(campaignAssetsDir(campaignId), safeName));
  const legacy = path.resolve(path.join(LEGACY_CAMPAIGN_IMAGES_ROOT, campaignId, safeName));
  const nestedDir = path.resolve(campaignAssetsDir(campaignId));
  const legacyDir = path.resolve(path.join(LEGACY_CAMPAIGN_IMAGES_ROOT, campaignId));

  for (const filePath of [nested, legacy]) {
    const base = filePath === nested ? nestedDir : legacyDir;
    const rel = path.relative(base, filePath);
    if (rel.startsWith("..") || path.isAbsolute(rel)) continue;
    try {
      await fs.access(filePath);
      return filePath;
    } catch {
      continue;
    }
  }
  return null;
}

export function mountCampaignAssetRoutes(app: Express): void {
  app.get("/api/campaign-assets/:campaignId/:filename", async (req: Request, res: Response) => {
    const campaignId = String(req.params.campaignId ?? "");
    const filename = String(req.params.filename ?? "");

    if (!CAMPAIGN_ID_RE.test(campaignId) || !ASSET_FILENAME_RE.test(filename)) {
      res.status(400).send("Invalid asset path");
      return;
    }

    const filePath = await resolveCampaignAssetFilePath(campaignId, filename);
    if (!filePath) {
      res.status(404).send("Not found");
      return;
    }

    res.sendFile(filePath, (err) => {
      if (err && !res.headersSent) {
        res.status(500).end();
      }
    });
  });
}
