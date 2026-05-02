export interface GenerationStatusStep {
  id:
    | "brief"
    | "analysis"
    | "angles"
    | "copy"
    | "prompts"
    | "images"
    | "recommendation";
  label: string;
}
