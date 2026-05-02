import express from "express";
import { ZodError, z } from "zod";
import { getCampaign } from "../lib/storage";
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

export function mountWebsiteRoutes(app: express.Express): void {
  app.post("/api/website/generate-from-campaign", async (req, res) => {
    try {
      const body = generateBodySchema.parse(req.body);
      let result: CampaignResult | undefined;

      if (body.campaignId) {
        result = getCampaign(body.campaignId);
        if (!result) {
          res.status(404).json({ error: "Campaign not found", campaignId: body.campaignId });
          return;
        }
      } else if (body.campaign && typeof body.campaign === "object") {
        const c = body.campaign as Record<string, unknown>;
        if (typeof c.id === "string" && c.brief && c.marketingAnalysis) {
          result = c as unknown as CampaignResult;
        }
      }

      if (!result) {
        res.status(400).json({ error: "Provide campaignId or full campaign object" });
        return;
      }

      const websiteInput = campaignResultToWebsiteInput(result);
      const base = websiteGeneratorBaseUrl();
      const wgRes = await fetch(`${base}/api/generate-website`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(websiteInput),
      });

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
        res.status(502).json({
          error: "Website generator failed",
          status: wgRes.status,
          details: data,
        });
        return;
      }

      const previewUrl = String(data.previewUrl ?? "");
      const downloadUrl = String(data.downloadUrl ?? "");
      const previewAbsoluteUrl = previewUrl.startsWith("http") ? previewUrl : `${base}${previewUrl}`;
      const downloadAbsoluteUrl = downloadUrl.startsWith("http") ? downloadUrl : `${base}${downloadUrl}`;

      res.json({
        ...data,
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
