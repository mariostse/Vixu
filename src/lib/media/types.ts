export type ImageQARecommendation =
  | "use_as_is"
  | "suggest_enhancement"
  | "require_enhancement";

export type ImageQASeverity = "warning" | "error";

export interface ImageQAIssue {
  id: string;
  label: string;
  severity: ImageQASeverity;
  suggestion: string;
}

export interface ImageQAResult {
  score: number;
  issues: ImageQAIssue[];
  recommendation: ImageQARecommendation;
  /** True when scoring failed and a safe default was returned. */
  error?: boolean;
}
