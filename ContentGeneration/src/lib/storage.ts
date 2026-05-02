import { randomUUID } from "node:crypto";
import type { CampaignResult } from "../types/campaign";

const campaigns = new Map<string, CampaignResult>();

export function saveCampaign(result: Omit<CampaignResult, "id" | "createdAt">): CampaignResult {
  const campaign: CampaignResult = {
    ...result,
    id: randomUUID(),
    createdAt: new Date().toISOString(),
  };
  campaigns.set(campaign.id, campaign);
  return campaign;
}

export function getCampaign(id: string): CampaignResult | undefined {
  return campaigns.get(id);
}
