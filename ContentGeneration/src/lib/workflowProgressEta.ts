import type { WorkflowProgressStep } from "../types/workflow";

/** Durées indicatives (secondes) pour l’estimation du temps restant. */
const NANO_EACH_SEC = 17;
const SEC: Partial<Record<WorkflowProgressStep | "nanoEach", number>> = {
  botpress: 14,
  marketResearch: 52,
  marketingAnalysis: 28,
  adAngles: 24,
  adCopy: 24,
  imagePrompts: 30,
  nanoEach: NANO_EACH_SEC,
  finalRecommendation: 24,
  totalSummary: 16,
};

const ORDER: WorkflowProgressStep[] = [
  "botpress",
  "marketResearch",
  "marketingAnalysis",
  "adAngles",
  "adCopy",
  "imagePrompts",
  "generatedImages",
  "finalRecommendation",
  "totalSummary",
];

function weightForStep(step: WorkflowProgressStep): number {
  if (step === "generatedImages") return NANO_EACH_SEC;
  return SEC[step] ?? 22;
}

/**
 * Estime les secondes restantes à partir de l’étape courante et de l’avancement images.
 */
export function estimateWorkflowRemainingSeconds(params: {
  step: WorkflowProgressStep;
  phase: "start" | "done" | "progress";
  imageTotal: number;
  imagesCompleted: number;
}): number {
  const idx = ORDER.indexOf(params.step);
  if (idx < 0) return Math.round(NANO_EACH_SEC * Math.max(1, params.imageTotal));

  let remaining = 0;
  const phaseWeight =
    params.phase === "done" ? 0 : params.phase === "progress" ? 0.4 : 0.65;

  for (let i = idx; i < ORDER.length; i++) {
    const s = ORDER[i];
    if (s === "generatedImages") {
      const pending = Math.max(0, params.imageTotal - params.imagesCompleted);
      remaining += NANO_EACH_SEC * pending;
      continue;
    }
    let w = weightForStep(s);
    if (i === idx) {
      w *= phaseWeight;
    }
    remaining += w;
  }

  return Math.max(5, Math.round(remaining));
}
