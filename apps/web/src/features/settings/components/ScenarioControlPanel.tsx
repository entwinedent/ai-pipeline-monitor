import { useState } from "react";
import type { ScenarioName } from "@apm/shared";
import { Badge, Button, Card } from "../../../components/ui";
import { useNow } from "../../../hooks";
import { formatDuration } from "../../../lib/format";
import { useActiveScenarios, useScenarioControls } from "../hooks/useScenarioControls";

const SCENARIO_UI: Record<
  ScenarioName,
  { label: string; description: string; defaultDurationMs: number }
> = {
  "latency-spike": {
    label: "Latency spike",
    description: "Multiplies generate-stage latency during the envelope.",
    defaultDurationMs: 45_000,
  },
  "cost-drift": {
    label: "Cost drift",
    description: "Gradually inflates output tokens and shifts toward apm-large.",
    defaultDurationMs: 120_000,
  },
  "quality-drop": {
    label: "Quality drop",
    description: "Lowers groundedness/relevance and raises guardrail flags.",
    defaultDurationMs: 60_000,
  },
  outage: {
    label: "Outage",
    description: "Sharply raises retrieve timeouts and error rate.",
    defaultDurationMs: 30_000,
  },
};

const SCENARIOS = Object.keys(SCENARIO_UI) as ScenarioName[];

const DURATION_OPTIONS = [
  { label: "30s", value: 30_000 },
  { label: "45s", value: 45_000 },
  { label: "1m", value: 60_000 },
  { label: "2m", value: 120_000 },
  { label: "5m", value: 300_000 },
] as const;

function remainingMs(startedAt: string, durationMs: number, now: number): number {
  return Math.max(0, durationMs - (now - Date.parse(startedAt)));
}

export function ScenarioControlPanel() {
  const [durationMs, setDurationMs] = useState<number>(60_000);
  const active = useActiveScenarios(2_000);
  const { start, stop } = useScenarioControls();
  const now = useNow(1_000);

  const activeByName = new Map((active.data?.scenarios ?? []).map((s) => [s.name, s]));
  const busy = start.isPending || stop.isPending;
  const error = start.error ?? stop.error;

  return (
    <Card>
      <div className="stack">
        <div>
          <h2>Scenario control panel</h2>
          <p className="muted">
            Trigger simulator scenarios from the UI. Active scenarios expire automatically.
          </p>
        </div>

        <div className="filter-field" style={{ maxWidth: "12rem" }}>
          <label htmlFor="scenario-duration">Duration</label>
          <select
            id="scenario-duration"
            value={durationMs}
            onChange={(event) => setDurationMs(Number(event.target.value))}
          >
            {DURATION_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        {(active.data?.scenarios.length ?? 0) > 0 ? (
          <div className="stack">
            <h3>Active</h3>
            {(active.data?.scenarios ?? []).map((scenario) => (
              <div className="row" key={scenario.name}>
                <Badge tone="warning">{scenario.name}</Badge>
                <span className="mono">
                  {formatDuration(remainingMs(scenario.startedAt, scenario.durationMs, now))} left
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="muted">No scenarios running.</p>
        )}

        {error ? <p className="muted">Scenario request failed: {error.message}</p> : null}

        <div
          className="grid"
          style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(16rem, 100%), 1fr))" }}
        >
          {SCENARIOS.map((name) => {
            const meta = SCENARIO_UI[name];
            const isActive = activeByName.has(name);
            return (
              <div
                className="card"
                key={name}
                style={{ boxShadow: "none" }}
                data-testid={`scenario-${name}`}
              >
                <div className="stack">
                  <div className="row" style={{ justifyContent: "space-between" }}>
                    <strong>{meta.label}</strong>
                    {isActive ? <Badge tone="warning">active</Badge> : null}
                  </div>
                  <p className="muted" style={{ margin: 0 }}>
                    {meta.description}
                  </p>
                  <p className="muted mono" style={{ margin: 0 }}>
                    default {formatDuration(meta.defaultDurationMs)}
                  </p>
                  <div className="row">
                    <Button
                      variant="primary"
                      data-testid={`start-${name}`}
                      disabled={busy}
                      onClick={() => start.mutate({ name, durationMs })}
                    >
                      Start
                    </Button>
                    <Button
                      variant="secondary"
                      data-testid={`stop-${name}`}
                      disabled={busy || !isActive}
                      onClick={() => stop.mutate(name)}
                    >
                      Stop
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Card>
  );
}
