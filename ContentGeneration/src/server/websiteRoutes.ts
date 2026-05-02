import { randomUUID } from "node:crypto";
import express from "express";
import { ZodError, z } from "zod";
import { hydrateCampaignResultDataImages } from "../lib/campaignAssetStorage";
import { getCampaign, saveCampaignSnapshot } from "../lib/storage";
import { campaignResultToWebsiteInput } from "../lib/campaignResultToWebsiteInput";
import type { CampaignResult } from "../types/campaign";

const generateBodySchema = z
  .object({
    campaignId: z.string().uuid().optional(),
    campaign: z.unknown().optional(),
  })
  .refine((d) => Boolean(d.campaignId ?? d.campaign), {
    message: "Provide campaignId or campaign",
  });

function websiteGeneratorBaseUrl(): string {
  return (process.env.WEBSITE_GENERATOR_URL || "http://127.0.0.1:8080").replace(/\/$/, "");
}

/** URL vue par le navigateur (LAN). Si non défini, identique à l’URL interne (fetch serveur → WG). */
function websiteGeneratorPublicBase(): string {
  const pub = process.env.WEBSITE_GENERATOR_PUBLIC_URL?.trim();
  if (pub) return pub.replace(/\/$/, "");
  return websiteGeneratorBaseUrl();
}

/** Réécrit une URL WG interne (127.0.0.1) vers l’origine publique pour les clients distants. */
function browserFacingWgAbsolute(internalAbsolute: string): string {
  const internal = websiteGeneratorBaseUrl();
  const pub = websiteGeneratorPublicBase();
  if (internal === pub) return internalAbsolute;
  try {
    const u = new URL(internalAbsolute);
    const iOrigin = new URL(internal.endsWith("/") ? internal.slice(0, -1) : internal).origin;
    if (u.origin !== iOrigin) return internalAbsolute;
    const base = pub.startsWith("http") ? pub : `http://${pub}`;
    const p = new URL(base.endsWith("/") ? base.slice(0, -1) : base);
    u.protocol = p.protocol;
    u.hostname = p.hostname;
    u.port = p.port;
    return u.toString();
  } catch {
    return internalAbsolute;
  }
}

/** Ajoute `campaignId` à l’URL pour que le frontend / analytics retrouve la campagne AdForge. */
function withCampaignQuery(absUrl: string, campaignId: string): string {
  try {
    const u = new URL(absUrl);
    u.searchParams.set("campaignId", campaignId);
    return u.toString();
  } catch {
    return absUrl;
  }
}

export function mountWebsiteRoutes(app: express.Express): void {
  /** Pas de nouvel appel au workflow ContentGeneration (`generate_ad_campaign`) : lecture campagne sauvegardée → mapping WebsiteInput → WG. */
  app.post("/api/website/generate-from-campaign", async (req, res) => {
    try {
      const body = generateBodySchema.parse(req.body);
      let result: CampaignResult | undefined;

      if (body.campaignId) {
        result = await getCampaign(body.campaignId);
        if (!result) {
          res.status(404).json({ error: "Campaign not found", campaignId: body.campaignId });
          return;
        }
      } else if (body.campaign && typeof body.campaign === "object") {
        const c = body.campaign as Record<string, unknown>;
        const hasBrief = Boolean(c.brief && typeof c.brief === "object");
        const hasAnalysis = Boolean(c.marketingAnalysis && typeof c.marketingAnalysis === "object");
        if (hasBrief && hasAnalysis) {
          const partial = c as unknown as CampaignResult;
          const ma = partial.marketingAnalysis;
          result = {
            ...partial,
            id: typeof c.id === "string" ? c.id : randomUUID(),
            createdAt:
              typeof c.createdAt === "string" ? c.createdAt : new Date().toISOString(),
            adAngles: Array.isArray(partial.adAngles) ? partial.adAngles : [],
            adCopy: Array.isArray(partial.adCopy) ? partial.adCopy : [],
            generatedImages: Array.isArray(partial.generatedImages) ? partial.generatedImages : [],
            imagePrompts: Array.isArray(partial.imagePrompts) ? partial.imagePrompts : [],
            marketResearch: partial.marketResearch ?? {
              trendSummary: "",
              competitorInsights: [],
              audienceSignals: [],
              opportunities: [],
              recommendedPositioning: ma?.positioning ?? "",
            },
            finalRecommendation: partial.finalRecommendation ?? {
              firstTest: "",
              why: "",
              audiencesToTest: [],
              budgetRecommendation: "",
              keyMetrics: [],
              nextIterationTips: [],
            },
            totalSummary: typeof partial.totalSummary === "string" ? partial.totalSummary : "",
          };
        }
      }

      if (!result) {
        res.status(400).json({ error: "Provide campaignId or full campaign object" });
        return;
      }

      const hydrated = await hydrateCampaignResultDataImages(result);
      await saveCampaignSnapshot(hydrated);

      const websiteInput = campaignResultToWebsiteInput(hydrated);
      const base = websiteGeneratorBaseUrl();
      const wgTimeoutMs = Number(process.env.WEBSITE_GENERATE_TIMEOUT_MS ?? 600_000);
      const wgAbort = new AbortController();
      const wgKill = setTimeout(() => wgAbort.abort(), wgTimeoutMs);

      let wgRes: Response;
      try {
        wgRes = await fetch(`${base}/api/generate-website`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(websiteInput),
          signal: wgAbort.signal,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        res.status(502).json({
          error: "WebsiteGenerator injoignable (réseau ou timeout)",
          details: msg,
          hint: `Lancer le stack WG sur ${base} — à la racine du hackathon : npm run dev:all ; ou seulement WG : npm run dev --prefix WebsiteGenerator. Variable WEBSITE_GENERATOR_URL côté ContentGeneration.`,
        });
        return;
      } finally {
        clearTimeout(wgKill);
      }

      const rawText = await wgRes.text();
      let data: Record<string, unknown>;
      try {
        data = JSON.parse(rawText) as Record<string, unknown>;
      } catch {
        res.status(502).json({
          error: "Website generator returned non-JSON",
          status: wgRes.status,
          details: rawText.slice(0, 500),
        });
        return;
      }

      if (!wgRes.ok) {
        const wgMsg =
          typeof data.error === "string"
            ? data.error
            : typeof data.message === "string"
              ? data.message
              : `Réponse HTTP ${wgRes.status}`;
        res.status(502).json({
          error: wgMsg,
          status: wgRes.status,
          details: data,
          hint:
            wgRes.status >= 500
              ? `Voir les logs WebsiteGenerator (WEBSITE_GENERATOR_URL=${base}). Souvent : service arrêté, clés LLM manquantes, ou erreur dans le workflow ADK.`
              : `Erreur de validation ou de génération côté WebsiteGenerator.`,
        });
        return;
      }

      const previewUrl = String(data.previewUrl ?? "");
      const downloadUrl = String(data.downloadUrl ?? "");
      let previewAbsoluteUrl = previewUrl.startsWith("http") ? previewUrl : `${base}${previewUrl}`;
      let downloadAbsoluteUrl = downloadUrl.startsWith("http") ? downloadUrl : `${base}${downloadUrl}`;
      previewAbsoluteUrl = browserFacingWgAbsolute(previewAbsoluteUrl);
      downloadAbsoluteUrl = browserFacingWgAbsolute(downloadAbsoluteUrl);
      previewAbsoluteUrl = withCampaignQuery(previewAbsoluteUrl, hydrated.id);
      downloadAbsoluteUrl = withCampaignQuery(downloadAbsoluteUrl, hydrated.id);

      res.json({
        ...data,
        campaignId: hydrated.id,
        previewAbsoluteUrl,
        downloadAbsoluteUrl,
      });
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(400).json({ error: "Validation failed", details: error.issues });
        return;
      }
      const message = error instanceof Error ? error.message : "Unknown error";
      res.status(500).json({ error: message });
    }
  });
}
