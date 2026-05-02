export type AdLanguage = "fr" | "en" | "bilingual";
export type AwarenessLevel = "cold" | "warm" | "hot";
export type MarketingPressure = "soft" | "medium" | "strong";

export type AdFormat = "4:5" | "9:16" | "1:1" | "16:9";

export interface CompanyInfo {
  companyName: string;
  website?: string;
  industry: string;
  shortDescription: string;
  mainOffer: string;
  priceRange?: string;
  targetGeo: string;
  language: AdLanguage;
}

export interface AdObjective {
  type:
    | "generate_leads"
    | "sell_direct"
    | "brand_awareness"
    | "get_dms"
    | "limited_offer"
    | "launch_product"
    | "local_clients"
    | "other";
  customObjective?: string;
}

export interface TargetAudience {
  idealCustomer: string;
  mainProblem: string;
  mainDesire: string;
  frequentObjections: string;
  awarenessLevel: AwarenessLevel;
}

export interface ToneAndStyle {
  desiredTones: string[];
  marketingAggressiveness: MarketingPressure;
  visualStyle: string;
  brandColors: string;
  wordsToAvoid: string;
  mandatoryWords: string;
}

export interface OptionalAssets {
  productImages: string[];
  logo?: string;
  oldAds: string[];
  freeNotes?: string;
}

export interface CampaignBrief {
  company: CompanyInfo;
  objective: AdObjective;
  audience: TargetAudience;
  style: ToneAndStyle;
  formats: AdFormat[];
  assets: OptionalAssets;
}

export interface MarketingAnalysis {
  positioning: string;
  audienceSummary: string;
  pains: string[];
  benefits: string[];
  objections: string[];
  strongestAngles: string[];
}

export interface AdAngle {
  id: string;
  angleName: string;
  insight: string;
  hook: string;
  promise: string;
  reasonToBelieve: string;
  cta: string;
}

export interface AdCopyItem {
  angleId: string;
  primaryText: string;
  headline: string;
  description: string;
  cta: string;
  caption: string;
  punchyVersion: string;
  professionalVersion: string;
  imageText: string;
}

export interface ImagePromptItem {
  angleId: string;
  aspectRatio: AdFormat;
  prompt: string;
  usage: "ad" | "instagram" | "portfolio";
  conceptTitle: string;
  conceptDescription: string;
}

export interface GeneratedImage {
  angleId: string;
  format: AdFormat;
  prompt: string;
  imageUrl: string;
  usage: "ad" | "instagram" | "portfolio";
  conceptTitle: string;
  conceptDescription: string;
}

export interface MarketResearch {
  trendSummary: string;
  competitorInsights: string[];
  audienceSignals: string[];
  opportunities: string[];
  recommendedPositioning: string;
}

export interface FinalRecommendation {
  firstTest: string;
  why: string;
  audiencesToTest: string[];
  budgetRecommendation: string;
  keyMetrics: string[];
  nextIterationTips: string[];
}

export interface CampaignResult {
  id: string;
  brief: CampaignBrief;
  marketResearch: MarketResearch;
  marketingAnalysis: MarketingAnalysis;
  adAngles: AdAngle[];
  adCopy: AdCopyItem[];
  imagePrompts: ImagePromptItem[];
  generatedImages: GeneratedImage[];
  finalRecommendation: FinalRecommendation;
  totalSummary: string;
  createdAt: string;
}
