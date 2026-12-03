import type { GuardrailReason } from "@apm/shared";

export const GUARDRAIL_REASON_LABELS: Record<GuardrailReason, string> = {
  pii: "PII detected",
  toxicity: "Toxicity",
  ungrounded: "Ungrounded answer",
  "off-topic": "Off-topic response",
  "prompt-injection": "Prompt injection",
};
