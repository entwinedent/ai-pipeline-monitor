import { ConnectionMonitor } from "./ConnectionMonitor";
import { ScenarioControlPanel } from "./ScenarioControlPanel";

export function SettingsPage() {
  return (
    <section className="page">
      <header className="page-header">
        <h1>Settings</h1>
        <p className="muted">Demo controls and configuration.</p>
      </header>
      <ScenarioControlPanel />
      <ConnectionMonitor />
    </section>
  );
}
