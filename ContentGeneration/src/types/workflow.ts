export type WorkflowProgressStep =
  | "botpress"
  | "marketResearch"
  | "marketingAnalysis"
  | "anglesCopy"
  | "imagePrompts"
  | "generatedImages"
  | "finalRecommendation"
  | "totalSummary";

export interface WorkflowProgressEvent {
  step: WorkflowProgressStep;
  phase: "start" | "done";
  /** Present when phase is done */
  payload?: unknown;
}
