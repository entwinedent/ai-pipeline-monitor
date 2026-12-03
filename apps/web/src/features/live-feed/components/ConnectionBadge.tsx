import { Badge } from "../../../components/ui";
import type { TraceStreamStatus } from "../../../lib/stream";

const STATUS_META: Record<
  TraceStreamStatus,
  { label: string; tone: "info" | "success" | "warning" | "danger" }
> = {
  connecting: { label: "Connecting", tone: "info" },
  live: { label: "Live", tone: "success" },
  reconnecting: { label: "Reconnecting", tone: "warning" },
  offline: { label: "Offline", tone: "danger" },
};

export function ConnectionBadge({ status }: { status: TraceStreamStatus }) {
  const meta = STATUS_META[status];
  return (
    <span role="status" aria-live="polite" className="live-status">
      <Badge tone={meta.tone}>{meta.label}</Badge>
    </span>
  );
}
