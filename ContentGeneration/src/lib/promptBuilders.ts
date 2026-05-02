import type { CampaignBrief } from "../types/campaign";
import type { AdAngle, AdCopyItem, MarketingAnalysis } from "../types/campaign";

export function buildMarketResearchPrompt(brief: CampaignBrief): string {
  return `You are a market intelligence analyst.
Use web-grounded context and return strict JSON only about the market for this company.
Brief: ${JSON.stringify(brief)}
Return:
{
  "trendSummary": "string",
  "competitorInsights": ["string"],
  "audienceSignals": ["string"],
  "opportunities": ["string"],
  "recommendedPositioning": "string"
}`;
}

export function buildMarketingAnalysisPrompt(brief: CampaignBrief): string {
  return `You are Gemini 3 Pro, a senior direct-response strategist.
Analyze this company brief and return strict JSON only.
Brief: ${JSON.stringify(brief)}
Required JSON format:
{
  "positioning": "string",
  "audienceSummary": "string",
  "pains": ["string"],
  "benefits": ["string"],
  "objections": ["string"],
  "strongestAngles": ["string"]
}`;
}

export function buildAdAnglesPrompt(
  brief: CampaignBrief,
  marketingAnalysis: MarketingAnalysis,
): string {
  return `Using this brief and analysis, generate exactly 3 ad angles in strict JSON.
Brief: ${JSON.stringify(brief)}
Analysis: ${JSON.stringify(marketingAnalysis)}
Angle 1 direct/problem, angle 2 benefit/result, angle 3 curiosity/differentiation.
JSON format:
[
  {
    "id": "angle-1",
    "angleName": "string",
    "insight": "string",
    "hook": "string",
    "promise": "string",
    "reasonToBelieve": "string",
    "cta": "string"
  }
]`;
}

export function buildAdCopyPrompt(brief: CampaignBrief, adAngles: AdAngle[]): string {
  return `Generate ad copy variants in strict JSON for each angle.
Brief: ${JSON.stringify(brief)}
Angles: ${JSON.stringify(adAngles)}
Return:
[
  {
    "angleId": "string",
    "primaryText": "string",
    "headline": "string",
    "description": "string",
    "cta": "string",
    "caption": "string",
    "punchyVersion": "string",
    "professionalVersion": "string",
    "imageText": "string"
  }
]`;
}

export function buildImagePromptPrompt(brief: CampaignBrief, adCopy: AdCopyItem[]): string {
  return `Generate image concepts and prompts in strict JSON.
First read the market research and then infer visual opportunities.
Then generate concepts compatible with Nano Banana 2.
Brief: ${JSON.stringify(brief)}
Ad copy: ${JSON.stringify(adCopy)}
Generate:
- 3 ad concepts (usage "ad")
- 2 Instagram feed/story visuals ONLY (usage "instagram") — no Facebook wording; optimized for Instagram crop (prefer 1:1 feed and 9:16 story)
- 2 normal visuals for website portfolio (usage "portfolio")
Each prompt must remain high contrast, readable, and coherent with brand style.
Return:
[
  {
    "angleId": "string",
    "aspectRatio": "4:5",
    "usage": "ad",
    "conceptTitle": "string",
    "conceptDescription": "string",
    "prompt": "string"
  }
]`;
}

export function buildFinalRecommendationPrompt(
  brief: CampaignBrief,
  results: {
    marketingAnalysis: MarketingAnalysis;
    adAngles: AdAngle[];
    adCopy: AdCopyItem[];
  },
): string {
  return `You are Gemini 3 Pro. Produce a strict JSON recommendation for first test.
Brief: ${JSON.stringify(brief)}
Results: ${JSON.stringify(results)}
Return:
{
  "firstTest": "string",
  "why": "string",
  "audiencesToTest": ["string"],
  "budgetRecommendation": "string",
  "keyMetrics": ["string"],
  "nextIterationTips": ["string"]
}`;
}

export function buildTotalSummaryPrompt(input: {
  brief: CampaignBrief;
  marketResearch: unknown;
  recommendation: unknown;
}): string {
  return `You are final quality controller. Return strict JSON only:
{
  "totalSummary": "1 concise paragraph summarizing total generated work and suggested first move"
}
Input: ${JSON.stringify(input)}`;
}
