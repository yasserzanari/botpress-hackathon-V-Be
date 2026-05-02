export type WorkflowProgressStep =
  | "botpress"
  | "marketResearch"
  | "marketingAnalysis"
  | "adAngles"
  | "adCopy"
  | "imagePrompts"
  | "generatedImages"
  | "finalRecommendation"
  | "totalSummary";

export interface WorkflowProgressEvent {
  step: WorkflowProgressStep;
  phase: "start" | "done" | "progress";
  payload?: unknown;
  /** Libellé aligné sur les logs `[generate_ad_campaign]` */
  label: string;
  /** Sous-texte (ex. image k/N, angles vs copies) */
  subtitle?: string;
  /** Étapes majeures terminées après cet événement (voir workflow) */
  milestonesCompleted: number;
  /** Total d’étapes majeures (actualisé après « image prompts ») */
  milestonesTotal: number;
  /** Position active affichée (1-based), pendant start/progress */
  activeStepNumber: number;
  /** Estimation serveur du temps restant (secondes) */
  estimatedRemainingSeconds: number;
}
