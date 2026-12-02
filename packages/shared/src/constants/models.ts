export const MODEL_IDS = ["apm-small", "apm-mid", "apm-large"] as const;
export type ModelId = (typeof MODEL_IDS)[number];
