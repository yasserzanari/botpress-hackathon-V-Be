import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { CampaignResult } from "../types/campaign";

/** Racine du package ContentGeneration — isolé du `cwd`, compatible plusieurs instances si dossiers distincts. */
const PKG_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const CAMPAIGN_DIR = path.join(PKG_ROOT, "data", "campaigns");

async function ensureCampaignDir(): Promise<void> {
  await fs.mkdir(CAMPAIGN_DIR, { recursive: true });
}

/** Dossier projet : `data/campaigns/<uuid>/` avec `campaign.json`, `meta.json`, `assets/`. */
export function campaignProjectDir(id: string): string {
  return path.join(CAMPAIGN_DIR, id);
}

function campaignJsonNestedPath(id: string): string {
  return path.join(campaignProjectDir(id), "campaign.json");
}

/** Ancien format plat (lecture seule pour compatibilité). */
function campaignJsonLegacyFlatPath(id: string): string {
  return path.join(CAMPAIGN_DIR, `${id}.json`);
}

async function writeCampaignProjectMeta(projectDir: string, campaign: CampaignResult): Promise<void> {
  const meta = {
    campaignId: campaign.id,
    createdAt: campaign.createdAt,
    companyName: campaign.brief.company.companyName,
    industry: campaign.brief.company.industry,
    mainOffer: campaign.brief.company.mainOffer,
    generatedImagesWithUrl: campaign.generatedImages.filter((g) => Boolean(g.imageUrl?.trim())).length,
    layout: {
      campaign: "campaign.json",
      meta: "meta.json",
      generatedAndProductImages: "assets/",
    },
  };
  await fs.writeFile(path.join(projectDir, "meta.json"), JSON.stringify(meta, null, 2), "utf8");
}

/**
 * Sauvegarde atomique sous `data/campaigns/<id>/campaign.json` + `meta.json`.
 * Les visuels vont dans `assets/` (voir `campaignAssetStorage`).
 */
export async function saveCampaign(
  result: Omit<CampaignResult, "id" | "createdAt">,
  options?: { id?: string },
): Promise<CampaignResult> {
  await ensureCampaignDir();
  const id =
    typeof options?.id === "string" && CAMPAIGN_ID_RE.test(options.id)
      ? options.id
      : randomUUID();
  const campaign: CampaignResult = {
    ...result,
    id,
    createdAt: new Date().toISOString(),
  };
  const projectDir = campaignProjectDir(campaign.id);
  await fs.mkdir(projectDir, { recursive: true });
  const filePath = path.join(projectDir, "campaign.json");
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(campaign), "utf8");
  await fs.rename(tmpPath, filePath);
  await writeCampaignProjectMeta(projectDir, campaign);
  return campaign;
}

export const CAMPAIGN_ID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function getCampaign(id: string): Promise<CampaignResult | undefined> {
  if (!CAMPAIGN_ID_RE.test(id)) {
    return undefined;
  }
  const candidates = [campaignJsonNestedPath(id), campaignJsonLegacyFlatPath(id)];
  for (const filePath of candidates) {
    try {
      const raw = await fs.readFile(filePath, "utf8");
      return JSON.parse(raw) as CampaignResult;
    } catch (e: unknown) {
      const code = e && typeof e === "object" && "code" in e ? (e as NodeJS.ErrnoException).code : undefined;
      if (code === "ENOENT") {
        continue;
      }
      throw e;
    }
  }
  return undefined;
}

/**
 * Réécrit `campaign.json` + `meta.json` sans changer l’id (ex. après avoir téléchargé des visuels sur disque).
 * Supprime l’ancien fichier plat `campaigns/<id>.json` s’il existait.
 */
export async function saveCampaignSnapshot(campaign: CampaignResult): Promise<void> {
  if (!CAMPAIGN_ID_RE.test(campaign.id)) return;
  const projectDir = campaignProjectDir(campaign.id);
  await fs.mkdir(projectDir, { recursive: true });
  const filePath = path.join(projectDir, "campaign.json");
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(campaign), "utf8");
  await fs.rename(tmpPath, filePath);
  await writeCampaignProjectMeta(projectDir, campaign);
  try {
    await fs.unlink(campaignJsonLegacyFlatPath(campaign.id));
  } catch {
    /* pas d’ancien fichier plat */
  }
}
