import { STAGE_NAMES, type StageName, type Trace } from "@apm/shared";

export const MIN_WATERFALL_WIDTH_PCT = 1.5;

export type WaterfallStage = {
  name: StageName;
  ran: boolean;
  status?: Trace["status"] | "not-run";
  startOffsetMs?: number;
  durationMs?: number;
  leftPct?: number;
  widthPct?: number;
  sharePct?: number;
};

export function computeWaterfall(trace: Trace): WaterfallStage[] {
  const total = Math.max(1, trace.totalLatencyMs);
  const byName = new Map(trace.stages.map((stage) => [stage.name, stage]));

  return STAGE_NAMES.map((name) => {
    const stage = byName.get(name);
    if (!stage) {
      return { name, ran: false, status: "not-run" as const };
    }
    const widthPct = Math.max(
      MIN_WATERFALL_WIDTH_PCT,
      (stage.durationMs / total) * 100,
    );
    return {
      name,
      ran: true,
      status: stage.status,
      startOffsetMs: stage.startOffsetMs,
      durationMs: stage.durationMs,
      leftPct: (stage.startOffsetMs / total) * 100,
      widthPct,
      sharePct: (stage.durationMs / total) * 100,
    };
  });
}
