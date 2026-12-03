export type ChartDatum = Record<string, string | number>;
export type ChartSeriesDef = { key: string; label: string; color: string };
export type ChartThresholdDef = { value: number; label: string; color?: string };

export function niceStep(range: number, targetTicks = 4): number {
  const raw = range / targetTicks;
  if (raw <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const normalized = raw / magnitude;
  const nice = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return nice * magnitude;
}

export function computeYDomain(
  data: ChartDatum[],
  series: ChartSeriesDef[],
  thresholds: ChartThresholdDef[],
  yDomain?: [number, number],
): { min: number; max: number } {
  const values = data.flatMap((row) => series.map((s) => Number(row[s.key]) || 0));
  values.push(...thresholds.map((t) => t.value));
  let min = yDomain?.[0] ?? Math.min(...values, 0);
  let max = yDomain?.[1] ?? Math.max(...values, 1);
  if (max - min < 1e-9) {
    max = min + 1;
  }
  if (!yDomain) {
    const pad = (max - min) * 0.08;
    min -= pad;
    max += pad;
  }
  return { min, max };
}

export function computeYTicks(min: number, max: number): number[] {
  const step = niceStep(max - min);
  const ticks: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max; v += step) {
    ticks.push(Number(v.toFixed(10)));
  }
  return ticks;
}

export function xTickIndexes(dataLength: number, maxTicks = 6): number[] {
  const count = Math.min(maxTicks, dataLength);
  return Array.from({ length: count }, (_, i) =>
    dataLength === 1 ? 0 : Math.round((i / (count - 1)) * (dataLength - 1)),
  );
}

export function yPosition(
  value: number,
  min: number,
  max: number,
  innerH: number,
  padTop: number,
): number {
  return padTop + innerH - ((value - min) / (max - min)) * innerH;
}
