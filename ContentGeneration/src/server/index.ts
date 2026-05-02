import cors from "cors";
import express from "express";
import { getGeminiApiKey, isGeminiConfigured } from "../lib/envGemini";
import { getBotpressStatus } from "../lib/envBotpress";
import { ZodError } from "zod";
import { campaignSchema } from "../lib/campaignSchema";
import { generateGeminiText } from "../lib/geminiTextClient";
import { generateImageWithNanoBanana } from "../lib/nanoBananaClient";
import { saveCampaign, getCampaign } from "../lib/storage";
import { generateAdCampaignWorkflow } from "./workflow/generateAdCampaign";
import { mountVibeRoutes } from "./vibeRoutes";
import { mountWebsiteRoutes } from "./websiteRoutes";

const app = express();
const port = Number(process.env.PORT || 8787);

app.use(cors());
app.use(express.json({ limit: "10mb" }));

mountVibeRoutes(app);
mountWebsiteRoutes(app);

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

/** Utile pour verifier que le backend voit bien GEMINI_API_KEY (sans exposer la cle) */
app.get("/api/config", (_req, res) => {
  const botpress = getBotpressStatus();
  res.json({
    geminiConfigured: isGeminiConfigured(),
    mockMode: !isGeminiConfigured(),
    geminiTextModel: process.env.GEMINI_TEXT_MODEL?.trim() || "gemini-3.1-pro-preview",
    nanoBananaModel: process.env.NANO_BANANA_MODEL?.trim() || "gemini-3.1-flash-image-preview",
    botpressMode: botpress.mode,
    botpressWorkflowId: botpress.workflowId,
  });
});

app.post("/api/campaigns/generate", async (req, res) => {
  try {
    const parsed = campaignSchema.parse(req.body);
    const workflowResult = await generateAdCampaignWorkflow(parsed);
    const saved = saveCampaign(workflowResult);
    res.json(saved);
  } catch (error) {
    console.error("[/api/campaigns/generate] error:", error);
    if (error instanceof ZodError) {
      const details = error.issues.map((issue) => ({
        path: issue.path,
        code: issue.code,
        message: issue.message,
      }));
      console.error("[/api/campaigns/generate] validation details:", details);
      res.status(400).json({ error: "Validation failed", details });
      return;
    }
    const message = error instanceof Error ? error.message : "Unknown server error";
    res.status(400).json({ error: message });
  }
});

app.post("/api/campaigns/generate-stream", async (req, res) => {
  try {
    const parsed = campaignSchema.parse(req.body);
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    const send = (obj: unknown) => {
      res.write(`data: ${JSON.stringify(obj)}\n\n`);
      const resAny = res as unknown as { flush?: () => void };
      resAny.flush?.();
    };

    const workflowResult = await generateAdCampaignWorkflow(parsed, {
      onProgress: (event) => send({ type: "progress", ...event }),
    });
    const saved = saveCampaign(workflowResult);
    send({ type: "complete", campaign: saved });
    res.end();
  } catch (error) {
    console.error("[/api/campaigns/generate-stream] error:", error);
    if (error instanceof ZodError) {
      const details = error.issues.map((issue) => ({
        path: issue.path,
        code: issue.code,
        message: issue.message,
      }));
      res.write(`data: ${JSON.stringify({ type: "error", error: "Validation failed", details })}\n\n`);
      res.end();
      return;
    }
    const message = error instanceof Error ? error.message : "Unknown server error";
    res.write(`data: ${JSON.stringify({ type: "error", error: message })}\n\n`);
    res.end();
  }
});

app.get("/api/campaigns/:id", (req, res) => {
  const campaign = getCampaign(req.params.id);
  if (!campaign) {
    res.status(404).json({ error: "Campaign not found" });
    return;
  }
  res.json(campaign);
});

app.post("/api/images/generate", async (req, res) => {
  try {
    const { prompt, aspectRatio = "4:5" } = req.body as {
      prompt?: string;
      aspectRatio?: "4:5" | "9:16" | "1:1" | "16:9";
    };
    if (!prompt) {
      res.status(400).json({ error: "prompt is required" });
      return;
    }
    const image = await generateImageWithNanoBanana(prompt, aspectRatio);
    res.json(image);
  } catch (error) {
    console.error("[/api/images/generate] error:", error);
    res.status(500).json({ error: "Image generation failed" });
  }
});

app.post("/api/copy/generate", async (req, res) => {
  try {
    const { prompt } = req.body as { prompt?: string };
    if (!prompt) {
      res.status(400).json({ error: "prompt is required" });
      return;
    }
    const text = await generateGeminiText(prompt, { responseMimeType: "text/plain" });
    res.json({ text });
  } catch (error) {
    console.error("[/api/copy/generate] error:", error);
    res.status(500).json({ error: "Gemini did not respond" });
  }
});

app.listen(port, () => {
  console.log(`AdForge API running on http://localhost:${port}`);
  const bp = getBotpressStatus();
  console.log(
    `[env] Botpress: mode=${bp.mode} workflow="${bp.workflowId}"`,
  );
  const key = getGeminiApiKey();
  if (key) {
    const masked =
      key.length > 14 ? `${key.slice(0, 6)}…${key.slice(-4)}` : "(cle courte — masquee)";
    console.log(`[env] GEMINI_API_KEY chargee (${masked}) — generation REELLE Gemini / Nano Banana`);
  } else {
    console.warn(
      "[env] GEMINI_API_KEY absente ou vide — mode MOCK (picsum + textes fictifs). Cree un fichier .env a la racine avec GEMINI_API_KEY=...",
    );
  }
});
