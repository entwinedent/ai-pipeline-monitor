import { scenarioNameSchema, type ScenarioName } from "@apm/shared";
import { env } from "../config/env";
import { scenarioManager } from "../simulator/scenarios";

/**
 * Demo director: in public mode, automatically run each scenario for
 * DEMO_SCENARIO_MS every DEMO_INTERVAL_MS so visitors always see the anomaly
 * pipeline fire without anyone touching the controls. Only starts a scenario
 * when none are active, and rotates through the catalog round-robin.
 */
export class DemoDirector {
  private timer: ReturnType<typeof setInterval> | undefined;
  private cursor = 0;

  constructor(
    private readonly scenarios: readonly ScenarioName[] = scenarioNameSchema.options,
    private readonly startScenario: (name: ScenarioName, durationMs: number) => void = (
      name,
      durationMs,
    ) => scenarioManager.start(name, durationMs),
    private readonly hasActive: () => boolean = () => scenarioManager.active().length > 0,
  ) {}

  start(): void {
    if (this.timer !== undefined) {
      return;
    }
    this.timer = setInterval(() => this.tick(), env.DEMO_INTERVAL_MS);
    // Fire once shortly after boot so the first visitor sees activity soon.
    setTimeout(() => this.tick(), 20_000).unref?.();
  }

  stop(): void {
    if (this.timer !== undefined) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }

  tick(): void {
    if (this.hasActive()) {
      return;
    }
    const name = this.scenarios[this.cursor % this.scenarios.length]!;
    this.cursor += 1;
    this.startScenario(name, env.DEMO_SCENARIO_MS);
    console.log(`[demo-director] started ${name} for ${env.DEMO_SCENARIO_MS}ms`);
  }
}

export const demoDirector = new DemoDirector();
