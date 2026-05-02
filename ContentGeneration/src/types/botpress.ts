import type { CampaignBrief } from "./campaign";

export interface BotpressWorkflowRequest {
  workflowId: string;
  input: CampaignBrief;
}

export interface BotpressWorkflowResponse {
  success: boolean;
  data?: unknown;
  error?: string;
}
