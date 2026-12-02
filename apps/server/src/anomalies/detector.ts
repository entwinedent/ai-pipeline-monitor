import type { Anomaly, StreamEvent, Trace } from "@apm/shared";
import type { Clock } from "../simulator/clock";
import type { StreamEventBus } from "../stream";
import { percentile } from "../utils/percentile";

export type DetectorBucket = {
  p95LatencyMs: number;
  errorRate: number;
  avgCostUsd: number;
  avgGroundedness: number;
};

type MetricKey = Anomaly["metric"];

const METRICS: MetricKey[] = ["latency", "errorRate", "cost", "quality"];
const ALPHA: Record<MetricKey, number> = {
  latency: 0.05,
  errorRate: 0.05,
  cost: 0.03,
  quality: 0.05,
};
const DIRECTION: Record<MetricKey, 1 | -1> = {
  latency: 1,
  errorRate: 1,
  cost: 1,
  quality: -1,
};
const WARN_Z = 3;
const CRIT_Z = 5;
const RESOLVE_Z = 1.5;
const CONSECUTIVE = 3;
const MIN_BASELINE_SAMPLES = 40;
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
  }
}

type MetricState = {
  mean: number | null;
  m2: number;
  samples: number;
  highCount: number;
  criticalCount: number;
  belowCount: number;
  anomaly: Anomaly | null;
};

type OpenBucket = {
  startMs: number;
  latencies: number[];
  count: number;
  errors: number;
  costUsd: number;
  groundedness: number;
};

export class AnomalyDetector {
  private readonly clock: Clock;
  private readonly bus: StreamEventBus | undefined;
  private readonly bucketMs: number;
  private readonly warnZ: number;
  private readonly critZ: number;
  private readonly resolveZ: number;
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
    resolveZ?: number;
    consecutive?: number;
  }) {
    this.clock = options.clock;
    this.bus = options.bus;
    this.bucketMs = options.bucketMs ?? 5_000;
    this.warnZ = options.warnZ ?? WARN_Z;
    this.critZ = options.critZ ?? CRIT_Z;
    this.resolveZ = options.resolveZ ?? RESOLVE_Z;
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
  }

  prime(traces: Trace[]): void {
    const sorted = [...traces].sort(
      (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt),
    );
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
    for (const metric of METRICS) {
      this.evaluate(metric, observedFor(metric, bucket), nowMs);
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
    };
  }

  private stateFor(metric: MetricKey): MetricState {
    let state = this.states.get(metric);
    if (!state) {
      state = { mean: null, m2: 0, samples: 0, highCount: 0, criticalCount: 0, belowCount: 0, anomaly: null };
      this.states.set(metric, state);
    }
    return state;
  }

  private evaluate(metric: MetricKey, value: number, nowMs: number): void {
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

    const std = Math.sqrt(Math.max(0, state.m2));
    const direction = DIRECTION[metric];
    let z: number;
    if (std <= 1e-9) {
      if (value === state.mean) {
        z = 0;
      } else {
        const worse = direction === 1 ? value > state.mean : value < state.mean;
        z = worse ? 1000 : -1000;
      }
    } else {
      z = (direction * (value - state.mean)) / std;
    }

    const open = state.anomaly !== null && state.anomaly.status === "open";

    if (this.suppressAnomalies) {
      if (state.anomaly === null && z <= this.warnZ) {
        this.updateBaseline(state, metric, value);
      }
      return;
    }

    if (z > this.warnZ) {
      state.highCount += 1;
      state.belowCount = 0;
      state.criticalCount = z > this.critZ ? state.criticalCount + 1 : 0;
    } else if (z < this.resolveZ) {
      state.belowCount += 1;
      state.highCount = 0;
      state.criticalCount = 0;
    } else {
      state.highCount = 0;
      state.criticalCount = 0;
      state.belowCount = 0;
    }

    if (open && state.anomaly) {
      if (state.belowCount >= this.consecutive) {
        this.resolve(state.anomaly, metric, value, nowMs);
        state.anomaly = null;
      } else if (
        state.anomaly.severity === "warning" &&
        state.criticalCount >= this.consecutive
      ) {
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
