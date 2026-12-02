export const STAGE_NAMES = ["retrieve", "rerank", "generate", "guardrail"] as const;
export type StageName = (typeof STAGE_NAMES)[number];
