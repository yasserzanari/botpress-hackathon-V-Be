import { z } from "zod";

export const campaignSchema = z.object({
  company: z.object({
    companyName: z.string().min(2),
    website: z.string().trim().optional(),
    industry: z.string().min(2),
    shortDescription: z.string().min(10),
    mainOffer: z.string().min(3),
    priceRange: z.string().optional(),
    targetGeo: z.string().min(2),
    language: z.enum(["fr", "en", "bilingual"]),
  }),
  objective: z.object({
    type: z.enum([
      "generate_leads",
      "sell_direct",
      "brand_awareness",
      "get_dms",
      "limited_offer",
      "launch_product",
      "local_clients",
      "other",
    ]),
    customObjective: z.string().optional(),
  }),
  audience: z.object({
    idealCustomer: z.string().min(3),
    mainProblem: z.string().min(3),
    mainDesire: z.string().min(3),
    frequentObjections: z.string().min(3),
    awarenessLevel: z.enum(["cold", "warm", "hot"]),
  }),
  style: z.object({
    desiredTones: z.array(z.string()).min(1),
    marketingAggressiveness: z.enum(["soft", "medium", "strong"]),
    visualStyle: z.string().min(3),
    brandColors: z.string().min(3),
    wordsToAvoid: z.string().optional().default(""),
    mandatoryWords: z.string().optional().default(""),
  }),
  formats: z
    .array(z.enum(["4:5", "9:16", "1:1", "16:9"]))
    .min(1)
    .max(4),
  assets: z.object({
    productImages: z.array(z.string()).default([]),
    logo: z.string().optional(),
    oldAds: z.array(z.string()).default([]),
    freeNotes: z.string().optional(),
  }),
});

export type CampaignSchemaInput = z.infer<typeof campaignSchema>;
