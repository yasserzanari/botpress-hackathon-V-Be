import { parseJsonFromGemini } from "../../lib/geminiJson";
import { generateGeminiText, isMockModeEnabled } from "../../lib/geminiTextClient";
import { generateImageWithNanoBanana } from "../../lib/nanoBananaClient";
import { triggerBotpressWorkflow } from "../../lib/botpressClient";
import {
  buildMarketResearchPrompt,
  buildAdAnglesPrompt,
  buildAdCopyPrompt,
  buildFinalRecommendationPrompt,
  buildImagePromptPrompt,
  buildMarketingAnalysisPrompt,
  buildTotalSummaryPrompt,
} from "../../lib/promptBuilders";
import type { WorkflowProgressEvent } from "../../types/workflow";
import type {
  AdAngle,
  AdCopyItem,
  AdFormat,
  CampaignBrief,
  FinalRecommendation,
  GeneratedImage,
  ImagePromptItem,
  MarketResearch,
  MarketingAnalysis,
} from "../../types/campaign";

function mockAnalysis(brief: CampaignBrief): MarketingAnalysis {
  return {
    positioning: `${brief.company.companyName} aide ${brief.audience.idealCustomer} a resoudre ${brief.audience.mainProblem}.`,
    audienceSummary: `${brief.audience.idealCustomer} avec niveau de conscience ${brief.audience.awarenessLevel}.`,
    pains: [brief.audience.mainProblem, "Manque de temps", "Resultats inconsistants"],
    benefits: ["Gain de temps", "ROI mesurable", "Simplicite d'execution"],
    objections: ["Prix", "Complexite", "Resultats incertains"],
    strongestAngles: ["Urgence du probleme", "Resultat concret", "Differenciation nette"],
  };
}

function mockAngles(): AdAngle[] {
  return [
    {
      id: "angle-1",
      angleName: "Le probleme invisible",
      insight: "Le client perd du temps sans s'en rendre compte.",
      hook: "Vous perdez des heures chaque semaine sans le voir.",
      promise: "Eliminez les blocages en quelques jours.",
      reasonToBelieve: "Approche testee avec des PME similaires.",
      cta: "Demander une demo",
    },
    {
      id: "angle-2",
      angleName: "Resultat rapide",
      insight: "Le client veut un resultat concret vite.",
      hook: "Obtenez des resultats des cette semaine.",
      promise: "Plus de leads qualifies sans complexite.",
      reasonToBelieve: "Framework optimise pour conversion Meta.",
      cta: "Commencer maintenant",
    },
    {
      id: "angle-3",
      angleName: "Differenciation claire",
      insight: "Le client veut se demarquer visuellement.",
      hook: "Votre marque doit se voir en 2 secondes.",
      promise: "Des creatives qui stoppent le scroll.",
      reasonToBelieve: "Prompts creatifs axes performance.",
      cta: "Voir des exemples",
    },
  ];
}

function mockCopy(angles: AdAngle[]): AdCopyItem[] {
  return angles.map((angle) => ({
    angleId: angle.id,
    primaryText: `${angle.hook} ${angle.promise}`,
    headline: angle.angleName,
    description: "Passez a une publicite plus claire et plus performante.",
    cta: angle.cta,
    caption: `${angle.hook} #croissance #ads`,
    punchyVersion: angle.hook,
    professionalVersion: `${angle.promise} ${angle.reasonToBelieve}`,
    imageText: angle.hook,
  }));
}

function mockImagePrompts(copy: AdCopyItem[], format: CampaignBrief["formats"][number]): ImagePromptItem[] {
  const ad = copy.map((c) => ({
    angleId: c.angleId,
    aspectRatio: format,
    usage: "ad" as const,
    conceptTitle: `Concept Ad ${c.angleId}`,
    conceptDescription: "Creative publicitaire orientee conversion Meta.",
    prompt: `Meta ad ${format}, high contrast, clear hierarchy, short text "${c.imageText}", no distorted faces, no clutter, no fake logos.`,
  }));
  const social: ImagePromptItem[] = [
    {
      angleId: "social-1",
      aspectRatio: "9:16",
      usage: "instagram",
      conceptTitle: "Story / Reels",
      conceptDescription: "Visuel vertical Instagram 9:16, dynamique, lisible au pouce.",
      prompt:
        "Instagram story or reel 9:16 only, brand colors, bold focal subject, minimal on-image text, native IG aesthetic, high contrast.",
    },
    {
      angleId: "social-2",
      aspectRatio: "1:1",
      usage: "instagram",
      conceptTitle: "Post fil d'actualite",
      conceptDescription: "Carre 1:1 pour le feed Instagram.",
      prompt:
        "Instagram feed post square 1:1, premium composition, scroll-stopping, polished IG feed style, brand-aligned.",
    },
  ];
  const portfolio: ImagePromptItem[] = [
    {
      angleId: "portfolio-1",
      aspectRatio: "16:9",
      usage: "portfolio",
      conceptTitle: "Hero site vitrine",
      conceptDescription: "Image hero propre sans surcharge de texte.",
      prompt: "Website hero visual 16:9, clean composition, no text, premium lighting, brand-aligned aesthetic.",
    },
    {
      angleId: "portfolio-2",
      aspectRatio: "1:1",
      usage: "portfolio",
      conceptTitle: "Section portfolio",
      conceptDescription: "Image produit/ambiance pour section portfolio.",
      prompt: "Portfolio showcase image 1:1, modern product scene, coherent brand colors, editorial quality.",
    },
  ];
  return [...ad, ...social, ...portfolio];
}

function mockRecommendation(): FinalRecommendation {
  return {
    firstTest: "Tester l'angle probleme invisible en premier.",
    why: "Il adresse une douleur immediate avec une promesse claire.",
    audiencesToTest: ["Audience lookalike clients", "Interets secteur", "Retargeting visiteurs"],
    budgetRecommendation: "30-50 CAD/jour pendant 7 jours.",
    keyMetrics: ["CTR", "CPC", "CPL", "Taux de conversion landing"],
    nextIterationTips: ["Iterer le hook", "Tester 2 visuels supplementaires", "Raccourcir headline"],
  };
}

function mockMarketResearch(brief: CampaignBrief): MarketResearch {
  return {
    trendSummary: `Dans ${brief.company.industry}, les creatives courtes et le proof-driven copy performent en ${brief.company.targetGeo}.`,
    competitorInsights: [
      "Les concurrents utilisent des promesses generiques et peu de preuves.",
      "Les creatives video courtes dominent l'acquisition froide.",
      "La differenciation visuelle est souvent faible sur le feed.",
    ],
    audienceSignals: [
      "L'audience compare rapidement 2-3 offres avant de cliquer.",
      "Le prix est acceptable si le gain concret est explicite.",
      "Le CTA direct avec benefice specifique performe mieux.",
    ],
    opportunities: [
      "Positionner l'offre comme solution rapide et mesurable.",
      "Montrer un avant/apres ou resultat concret des 2 premieres secondes.",
      "Tester creatives social-native + variantes portfolio.",
    ],
    recommendedPositioning: "Performance claire, execution simple, resultat visible rapidement.",
  };
}

function normalizeImagePrompts(raw: unknown, fallbackFormat: CampaignBrief["formats"][number]): ImagePromptItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item, index) => {
    const o = item as Record<string, unknown>;
    const usageRaw = String(o.usage ?? "ad");
    const usage: ImagePromptItem["usage"] =
      usageRaw === "instagram" || usageRaw === "instagram_facebook"
        ? "instagram"
        : usageRaw === "portfolio"
          ? "portfolio"
          : "ad";
    const ar = String(o.aspectRatio ?? fallbackFormat);
    const aspectRatio = (["4:5", "9:16", "1:1", "16:9"].includes(ar) ? ar : fallbackFormat) as AdFormat;
    return {
      angleId: String(o.angleId ?? `item-${index + 1}`),
      aspectRatio,
      prompt: String(o.prompt ?? ""),
      usage,
      conceptTitle: String(o.conceptTitle ?? `Concept ${index + 1}`),
      conceptDescription: String(o.conceptDescription ?? ""),
    };
  });
}

async function geminiJson<T>(
  prompt: string,
  options?: Parameters<typeof generateGeminiText>[1],
): Promise<T> {
  const raw = await generateGeminiText(prompt, options);
  try {
    return parseJsonFromGemini<T>(raw);
  } catch (err) {
    console.error("[geminiJson] JSON invalide — extrait brut:", raw.slice(0, 900));
    throw err;
  }
}

export interface GenerateWorkflowOptions {
  onProgress?: (event: WorkflowProgressEvent) => void;
}

export async function generateAdCampaignWorkflow(
  brief: CampaignBrief,
  options: GenerateWorkflowOptions = {},
) {
  const emit = (event: WorkflowProgressEvent) => {
    options.onProgress?.(event);
  };

  const normalizedBrief = brief;

  emit({ step: "botpress", phase: "start" });
  console.log("[generate_ad_campaign] Botpress workflow trigger");
  const bp = await triggerBotpressWorkflow(normalizedBrief);
  if (!bp.success) {
    const detail = bp.error?.trim() ? bp.error : "erreur inconnue Botpress";
    throw new Error(`Botpress — ${detail}`);
  }
  emit({ step: "botpress", phase: "done" });

  emit({ step: "marketResearch", phase: "start" });
  console.log("[generate_ad_campaign] Market research (Gemini 3 Pro + search tool)");
  let marketResearch: MarketResearch;
  if (isMockModeEnabled()) {
    marketResearch = mockMarketResearch(normalizedBrief);
  } else {
    try {
      marketResearch = await geminiJson<MarketResearch>(buildMarketResearchPrompt(normalizedBrief), {
        useGoogleSearch: true,
      });
    } catch (err) {
      console.warn(
        "[generate_ad_campaign] Market research avec Google Search a echoue — nouvel essai sans outil:",
        err,
      );
      marketResearch = await geminiJson<MarketResearch>(buildMarketResearchPrompt(normalizedBrief), {
        useGoogleSearch: false,
      });
    }
  }
  emit({ step: "marketResearch", phase: "done", payload: marketResearch });

  emit({ step: "marketingAnalysis", phase: "start" });
  console.log("[generate_ad_campaign] Marketing analysis");
  const marketingAnalysis: MarketingAnalysis = isMockModeEnabled()
    ? mockAnalysis(brief)
    : await geminiJson<MarketingAnalysis>(buildMarketingAnalysisPrompt(normalizedBrief));
  emit({ step: "marketingAnalysis", phase: "done", payload: marketingAnalysis });

  emit({ step: "anglesCopy", phase: "start" });
  console.log("[generate_ad_campaign] Angles + copy");
  const adAngles: AdAngle[] = isMockModeEnabled()
    ? mockAngles()
    : await geminiJson<AdAngle[]>(buildAdAnglesPrompt(normalizedBrief, marketingAnalysis));
  const adCopy: AdCopyItem[] = isMockModeEnabled()
    ? mockCopy(adAngles)
    : await geminiJson<AdCopyItem[]>(buildAdCopyPrompt(normalizedBrief, adAngles));
  emit({ step: "anglesCopy", phase: "done", payload: { adAngles, adCopy } });

  emit({ step: "imagePrompts", phase: "start" });
  console.log("[generate_ad_campaign] Image concepts + prompts");
  const imagePromptsRaw = isMockModeEnabled()
    ? mockImagePrompts(adCopy, normalizedBrief.formats[0])
    : await geminiJson<unknown>(
        `${buildImagePromptPrompt(normalizedBrief, adCopy)}\nMarket research context: ${JSON.stringify(marketResearch)}`,
      );
  const imagePrompts = isMockModeEnabled()
    ? (imagePromptsRaw as ImagePromptItem[])
    : normalizeImagePrompts(imagePromptsRaw, normalizedBrief.formats[0]);
  emit({ step: "imagePrompts", phase: "done", payload: { imagePrompts } });

  emit({ step: "generatedImages", phase: "start", payload: { total: imagePrompts.length } });
  console.log("[generate_ad_campaign] Nano Banana 2 image generation");
  const generatedImages: GeneratedImage[] = [];
  for (const promptItem of imagePrompts) {
    try {
      const image = await generateImageWithNanoBanana(promptItem.prompt, promptItem.aspectRatio);
      generatedImages.push({
        angleId: promptItem.angleId,
        format: promptItem.aspectRatio,
        prompt: promptItem.prompt,
        imageUrl: image.imageUrl,
        usage: promptItem.usage,
        conceptTitle: promptItem.conceptTitle,
        conceptDescription: promptItem.conceptDescription,
      });
    } catch (err) {
      console.error("[generate_ad_campaign] Image failed:", promptItem.angleId, err);
      generatedImages.push({
        angleId: promptItem.angleId,
        format: promptItem.aspectRatio,
        prompt: promptItem.prompt,
        imageUrl: "",
        usage: promptItem.usage,
        conceptTitle: promptItem.conceptTitle,
        conceptDescription: promptItem.conceptDescription,
      });
    }
    emit({ step: "generatedImages", phase: "done", payload: { images: [...generatedImages] } });
  }

  emit({ step: "finalRecommendation", phase: "start" });
  console.log("[generate_ad_campaign] Final recommendation");
  const finalRecommendation: FinalRecommendation = isMockModeEnabled()
    ? mockRecommendation()
    : await geminiJson<FinalRecommendation>(
        buildFinalRecommendationPrompt(normalizedBrief, {
          marketingAnalysis,
          adAngles,
          adCopy,
        }),
      );
  emit({ step: "finalRecommendation", phase: "done", payload: finalRecommendation });

  emit({ step: "totalSummary", phase: "start" });
  console.log("[generate_ad_campaign] Total summary (last LLM)");
  const totalSummary = isMockModeEnabled()
    ? "Campagne complete generee: market research, concepts visuels ads/social/portfolio, images et recommandation de test."
    : (
        await geminiJson<{ totalSummary: string }>(
          buildTotalSummaryPrompt({
            brief: normalizedBrief,
            marketResearch,
            recommendation: finalRecommendation,
          }),
        )
      ).totalSummary;
  emit({ step: "totalSummary", phase: "done", payload: { totalSummary } });

  return {
    brief: normalizedBrief,
    marketResearch,
    marketingAnalysis,
    adAngles,
    adCopy,
    imagePrompts,
    generatedImages,
    finalRecommendation,
    totalSummary,
  };
}
