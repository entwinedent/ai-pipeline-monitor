import type { Anomaly, StreamEvent, Trace } from "@apm/shared";
import type { Clock } from "../simulator/clock";
import type { StreamEventBus } from "../stream";
import { percentile } from "../utils/percentile";

export type DetectorBucket = {
  p95LatencyMs: number;
  errorRate: number;
  avgCostUsd: number;
  avgGroundedness: number;
  flaggedRate?: number;
  count?: number;
};

type MetricKey = Anomaly["metric"];

const METRICS: MetricKey[] = ["latency", "errorRate", "cost", "quality", "guardrailRate"];
const ALPHA: Record<MetricKey, number> = {
  latency: 0.05,
  errorRate: 0.05,
  cost: 0.03,
  quality: 0.05,
  guardrailRate: 0.05,
};
const DIRECTION: Record<MetricKey, 1 | -1> = {
  latency: 1,
  errorRate: 1,
  cost: 1,
  quality: -1,
  guardrailRate: 1,
};
const WARN_Z = 3;
const CRIT_Z = 5;
const CONSECUTIVE = 3;
const MIN_BASELINE_SAMPLES = 40;
const MIN_BUCKET_TRACES = 8;
const DEFAULT_BUCKET_COUNT = 15;
const MAX_RECORDS = 500;

function observedFor(metric: MetricKey, bucket: DetectorBucket): number {
  switch (metric) {
    case "latency":
      return bucket.p95LatencyMs;
    case "errorRate":
      return bucket.errorRate;
    case "cost":
      return bucket.avgCostUsd;
    case "quality":
      return bucket.avgGroundedness;
    case "guardrailRate":
      return bucket.flaggedRate ?? 0;
  }
}

type MetricState = {
  mean: number | null;
  m2: number;
  samples: number;
  highCount: number;
  criticalCount: number;
  calmCount: number;
  anomaly: Anomaly | null;
};

type OpenBucket = {
  startMs: number;
  latencies: number[];
  count: number;
  errors: number;
  costUsd: number;
  groundedness: number;
  flagged: number;
};

export class AnomalyDetector {
  private readonly clock: Clock;
  private readonly bus: StreamEventBus | undefined;
  private readonly bucketMs: number;
  private readonly warnZ: number;
  private readonly critZ: number;
  private readonly consecutive: number;
  private readonly states = new Map<MetricKey, MetricState>();
  private readonly records: Anomaly[] = [];
  private readonly anomalySeq = { value: 0 };
  private current: OpenBucket | null = null;
  private suppressAnomalies = false;

  constructor(options: {
    clock: Clock;
    bus?: StreamEventBus;
    bucketMs?: number;
    warnZ?: number;
    critZ?: number;
    consecutive?: number;
  }) {
    this.clock = options.clock;
    this.bus = options.bus;
    this.bucketMs = options.bucketMs ?? 5_000;
    this.warnZ = options.warnZ ?? WARN_Z;
    this.critZ = options.critZ ?? CRIT_Z;
    this.consecutive = options.consecutive ?? CONSECUTIVE;
  }

  addTrace(trace: Trace): void {
    const timestamp = Date.parse(trace.createdAt);
    const startMs = Math.floor(timestamp / this.bucketMs) * this.bucketMs;

    if (this.current && startMs > this.current.startMs) {
      this.ingestBucket(this.computeBucket(this.current));
      this.current = null;
    }
    if (!this.current) {
      this.current = {
        startMs,
        latencies: [],
        count: 0,
        errors: 0,
        costUsd: 0,
        groundedness: 0,
        flagged: 0,
      };
    }
    if (startMs < this.current.startMs) {
      return;
    }

    this.current.latencies.push(trace.totalLatencyMs);
    this.current.count += 1;
    if (trace.status !== "ok") {
      this.current.errors += 1;
    }
    this.current.costUsd += trace.costUsd;
    this.current.groundedness += trace.scores.groundedness;
    if (trace.guardrailFlagged) {
      this.current.flagged += 1;
    }
  }

  prime(traces: Trace[]): void {
    const sorted = [...traces].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
    this.suppressAnomalies = true;
    try {
      for (const trace of sorted) {
        this.addTrace(trace);
      }
    } finally {
      this.suppressAnomalies = false;
    }
  }

  ingestBucket(bucket: DetectorBucket, nowMs = this.clock.now()): void {
    const count = bucket.count ?? DEFAULT_BUCKET_COUNT;
    if (count < MIN_BUCKET_TRACES && !this.suppressAnomalies) {
      return;
    }
    for (const metric of METRICS) {
      this.evaluate(metric, observedFor(metric, bucket), nowMs, count);
    }
  }

  list(): Anomaly[] {
    return this.records.map((anomaly) => ({ ...anomaly }));
  }

  private computeBucket(bucket: OpenBucket): DetectorBucket {
    const count = Math.max(1, bucket.count);
    return {
      p95LatencyMs: percentile(bucket.latencies, 95),
      errorRate: bucket.errors / count,
      avgCostUsd: bucket.costUsd / count,
      avgGroundedness: bucket.groundedness / count,
      flaggedRate: bucket.flagged / count,
      count: bucket.count,
    };
  }

  private stateFor(metric: MetricKey): MetricState {
    let state = this.states.get(metric);
    if (!state) {
      state = {
        mean: null,
        m2: 0,
        samples: 0,
        highCount: 0,
        criticalCount: 0,
        calmCount: 0,
        anomaly: null,
      };
      this.states.set(metric, state);
    }
    return state;
  }

  private evaluate(metric: MetricKey, value: number, nowMs: number, count: number): void {
    const state = this.stateFor(metric);
    if (state.mean === null) {
      state.mean = value;
      state.samples = 1;
      return;
    }
    if (state.samples < MIN_BASELINE_SAMPLES) {
      state.samples += 1;
      this.updateBaseline(state, metric, value);
      return;
    }

    const ewmaSigma = Math.sqrt(Math.max(0, state.m2));
    const sigma =
      metric === "errorRate" || metric === "guardrailRate"
        ? Math.max(ewmaSigma, this.binomialFloor(state.mean, count))
        : ewmaSigma;
    const direction = DIRECTION[metric];
    let z: number;
    if (sigma <= 1e-9) {
      if (value === state.mean) {
        z = 0;
      } else {
        const worse = direction === 1 ? value > state.mean : value < state.mean;
        z = worse ? 1000 : -1000;
      }
    } else {
      z = (direction * (value - state.mean)) / sigma;
    }

    const open = state.anomaly !== null && state.anomaly.status === "open";
    const material = this.isMaterial(metric, value, state.mean);

    if (this.suppressAnomalies) {
      if (state.anomaly === null && z <= this.warnZ) {
        this.updateBaseline(state, metric, value);
      }
      return;
    }

    if (z > this.warnZ && material) {
      state.highCount += 1;
      state.calmCount = 0;
      state.criticalCount = z > this.critZ ? state.criticalCount + 1 : 0;
    } else {
      state.highCount = 0;
      state.criticalCount = 0;
      state.calmCount += 1;
    }

    if (open && state.anomaly) {
      if (state.calmCount >= this.consecutive) {
        this.resolve(state.anomaly, metric, value, nowMs);
        state.anomaly = null;
      } else if (state.anomaly.severity === "warning" && state.criticalCount >= this.consecutive) {
        this.resolve(state.anomaly, metric, value, nowMs, "escalated");
        state.anomaly = null;
        this.open(metric, "critical", value, state.mean, z, nowMs);
      }
    } else if (!open) {
      if (state.criticalCount >= this.consecutive) {
        this.open(metric, "critical", value, state.mean, z, nowMs);
      } else if (state.highCount >= this.consecutive) {
        this.open(metric, "warning", value, state.mean, z, nowMs);
      }
    }

    if (state.anomaly === null && z <= this.warnZ) {
      this.updateBaseline(state, metric, value);
    }
  }

  private updateBaseline(state: MetricState, metric: MetricKey, value: number): void {
    if (state.mean === null) {
      state.mean = value;
      return;
    }
    const alpha = ALPHA[metric];
    const nextMean = state.mean + alpha * (value - state.mean);
    const residual = value - nextMean;
    state.m2 += alpha * (residual * residual - state.m2);
    state.mean = nextMean;
  }

  private binomialFloor(p0: number, count: number): number {
    const p = Math.min(0.99, Math.max(0.01, p0));
    return Math.sqrt((p * (1 - p)) / Math.max(1, count));
  }

  private isMaterial(metric: MetricKey, value: number, mean: number): boolean {
    switch (metric) {
      case "latency":
        return value >= mean * 1.25;
      case "errorRate":
        return value - mean >= 0.03;
      case "guardrailRate":
        return value - mean >= 0.05;
      case "cost":
        return value >= mean * 1.2;
      case "quality":
        return mean - value >= 0.05;
    }
  }

  private open(
    metric: MetricKey,
    severity: Anomaly["severity"],
    observed: number,
    baseline: number,
    z: number,
    nowMs: number,
  ): void {
    this.anomalySeq.value += 1;
    const anomaly: Anomaly = {
      id: `anomaly_${metric}_${this.anomalySeq.value}`,
      metric,
      severity,
      status: "open",
      openedAt: new Date(nowMs).toISOString(),
      baseline,
      observed,
      message: `${metric} z=${z.toFixed(2)}`,
    };
    this.stateFor(metric).anomaly = anomaly;
    this.records.push(anomaly);
    if (this.records.length > MAX_RECORDS) {
      this.records.splice(0, this.records.length - MAX_RECORDS);
    }
    this.emit({ type: "anomaly", anomaly: { ...anomaly } });
  }

  private resolve(
    anomaly: Anomaly,
    metric: MetricKey,
    observed: number,
    nowMs: number,
    reason?: string,
  ): void {
    anomaly.status = "resolved";
    anomaly.resolvedAt = new Date(nowMs).toISOString();
    anomaly.observed = observed;
    if (reason) {
      anomaly.message = `${metric} ${reason}`;
    }
    this.emit({ type: "anomaly", anomaly: { ...anomaly } });
  }

  private emit(event: StreamEvent): void {
    this.bus?.publish(event);
  }
}
