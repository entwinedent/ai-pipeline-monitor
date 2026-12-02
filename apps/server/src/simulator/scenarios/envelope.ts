export function scenarioEnvelope(elapsedMs: number, durationMs: number): number {
  if (durationMs <= 0) {
    return 0;
  }

  const progress = Math.min(Math.max(elapsedMs, 0), durationMs) / durationMs;
  const ramp = 0.2;

  if (progress < ramp) {
    return progress / ramp;
  }
  if (progress > 1 - ramp) {
    return Math.max(0, (1 - progress) / ramp);
  }
  return 1;
}
