import express from "express";
import fs from "node:fs";
import path from "node:path";
import multer from "multer";
import { randomUUID } from "node:crypto";
import { ZodError, z } from "zod";
import { campaignSchema } from "../lib/campaignSchema";
import { vibePayloadToCampaignInput, type VibeFormPayload } from "../lib/vibePayloadToCampaign";

const uploadsRoot = path.join(process.cwd(), "uploads");
fs.mkdirSync(uploadsRoot, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadsRoot);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname) || ".bin";
    cb(null, `${randomUUID()}${ext}`);
  },
});

export const vibeImagesUpload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024, files: 12 },
});

const vibeRequestBodySchema = z.object({
  businessName: z.string().optional(),
  businessType: z.string().optional(),
  location: z.string().optional(),
  targetCustomer: z.string().optional(),
  styleVibe: z.string().optional(),
  description: z.string().optional(),
  logo: z.string().optional(),
  channels: z.array(z.string()).optional(),
  productImageUrls: z.array(z.string()).optional(),
});

export function publicApiBase(): string {
  const port = process.env.PORT || "8787";
  return (process.env.ADFORGE_PUBLIC_URL || `http://127.0.0.1:${port}`).replace(/\/$/, "");
}

export function mountVibeRoutes(app: express.Express): void {
  app.use("/uploads", express.static(uploadsRoot));

  app.post("/api/vibe/map", (req, res) => {
    try {
      const parsed = vibeRequestBodySchema.parse(req.body);
      const { productImageUrls, ...rest } = parsed;
      const payload = rest as VibeFormPayload;
      const campaign = campaignSchema.parse(
        vibePayloadToCampaignInput(payload, { productImageUrls: productImageUrls ?? [] }),
      );
      res.json({ campaign });
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(400).json({ error: "Validation failed", details: error.issues });
        return;
      }
      const message = error instanceof Error ? error.message : "Unknown error";
      res.status(400).json({ error: message });
    }
  });

  app.post("/api/vibe/brief", (req, res) => {
    try {
      const parsed = vibeRequestBodySchema.parse(req.body);
      const { productImageUrls, ...rest } = parsed;
      const payload = rest as VibeFormPayload;
      const campaign = campaignSchema.parse(
        vibePayloadToCampaignInput(payload, { productImageUrls: productImageUrls ?? [] }),
      );
      res.json({ campaign });
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(400).json({ error: "Validation failed", details: error.issues });
        return;
      }
      const message = error instanceof Error ? error.message : "Unknown error";
      res.status(400).json({ error: message });
    }
  });

  app.post("/api/vibe/uploads", vibeImagesUpload.array("images", 12), (req, res) => {
    const base = publicApiBase();
    const files = req.files as Express.Multer.File[] | undefined;
    if (!files?.length) {
      res.status(400).json({ error: "No image files (field name: images)" });
      return;
    }
    const urls = files.map((f) => `${base}/uploads/${encodeURIComponent(f.filename)}`);
    res.json({ urls });
  });
}
