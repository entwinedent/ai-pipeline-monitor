import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { MODEL_IDS } from "@apm/shared";
import { Button } from "../../../components/ui";
import { useDebounce } from "../../../hooks";

const STATUS_OPTIONS = ["ok", "error", "timeout"] as const;

export function FilterBar() {
  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get("status") ?? "";
  const model = searchParams.get("model") ?? "";
  const minLatencyParam = searchParams.get("minLatencyMs") ?? "";
  const [latencyInput, setLatencyInput] = useState(minLatencyParam);
  const debouncedLatency = useDebounce(latencyInput, 300);
  const skipLatencySync = useRef(false);
  const [lastLatencyParam, setLastLatencyParam] = useState(minLatencyParam);

  // Adjust state during render when the URL param changes externally
  // (e.g. Clear filters, back navigation) instead of syncing in an effect.
  if (lastLatencyParam !== minLatencyParam) {
    setLastLatencyParam(minLatencyParam);
    setLatencyInput(minLatencyParam);
  }

  useEffect(() => {
    if (skipLatencySync.current) {
      skipLatencySync.current = false;
      return;
    }
    const trimmed = debouncedLatency.trim();
    if (trimmed === minLatencyParam) return;

    if (trimmed === "") {
      updateParam(setSearchParams, "minLatencyMs", "");
      return;
    }

    const value = Number(trimmed);
    if (!Number.isFinite(value) || value < 0) return;
    updateParam(setSearchParams, "minLatencyMs", String(Math.floor(value)));
  }, [debouncedLatency, minLatencyParam, setSearchParams]);

  const hasFilters = Boolean(status || model || minLatencyParam);

  return (
    <div className="filter-bar row" role="search" aria-label="Filter traces">
      <label className="filter-field">
        <span>Status</span>
        <select
          value={status}
          onChange={(event) => updateParam(setSearchParams, "status", event.target.value)}
          aria-label="Filter by status"
        >
          <option value="">All statuses</option>
          {STATUS_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </label>

      <label className="filter-field">
        <span>Model</span>
        <select
          value={model}
          onChange={(event) => updateParam(setSearchParams, "model", event.target.value)}
          aria-label="Filter by model"
        >
          <option value="">All models</option>
          {MODEL_IDS.map((id) => (
            <option key={id} value={id}>
              {id}
            </option>
          ))}
        </select>
      </label>

      <label className="filter-field">
        <span>Min latency</span>
        <input
          type="number"
          min={0}
          step={100}
          inputMode="numeric"
          value={latencyInput}
          onChange={(event) => setLatencyInput(event.target.value)}
          placeholder="ms"
          aria-label="Minimum latency in milliseconds"
        />
      </label>

      {hasFilters ? (
        <Button
          variant="ghost"
          onClick={() => {
            skipLatencySync.current = true;
            setLatencyInput("");
            setSearchParams({}, { replace: true });
          }}
        >
          Clear
        </Button>
      ) : null}
    </div>
  );
}

function updateParam(
  setSearchParams: ReturnType<typeof useSearchParams>[1],
  key: string,
  value: string,
) {
  setSearchParams(
    (previous) => {
      const next = new URLSearchParams(previous);
      if (value) {
        next.set(key, value);
      } else {
        next.delete(key);
      }
      return next;
    },
    { replace: true },
  );
}
