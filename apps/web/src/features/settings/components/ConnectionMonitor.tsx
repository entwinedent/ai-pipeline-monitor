import { Badge, Card } from "../../../components/ui";
import { formatDateTime, formatDuration } from "../../../lib/format";
import { useNetworkSnapshot } from "../../../hooks";

function streamTone(status: string): "success" | "warning" | "danger" | "neutral" {
  if (status === "live") return "success";
  if (status === "connecting" || status === "reconnecting") return "warning";
  if (status === "offline") return "danger";
  return "neutral";
}

export function ConnectionMonitor() {
  const { calls, streams } = useNetworkSnapshot();

  return (
    <Card className="connection-monitor">
      <h2>Connection monitor</h2>
      <p className="muted">
        Live SSE connections and recent API calls from this tab. Exactly one{" "}
        <code>/api/stream</code> connection should be open per mounted page.
      </p>

      <h3>
        Stream connections <Badge tone={streams.length === 1 ? "success" : "warning"}>{streams.length}</Badge>
      </h3>
      {streams.length === 0 ? (
        <p className="muted">No active stream connections.</p>
      ) : (
        <ul className="connection-list">
          {streams.map((stream) => (
            <li key={stream.id}>
              <code>{stream.url}</code>{" "}
              <Badge tone={streamTone(stream.status)}>{stream.status}</Badge>{" "}
              <span className="muted">opened {formatDateTime(stream.openedAt)}</span>
            </li>
          ))}
        </ul>
      )}

      <h3>Recent API calls</h3>
      {calls.length === 0 ? (
        <p className="muted">No API calls recorded yet.</p>
      ) : (
        <div className="table-wrap">
          <table className="traces-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Method</th>
                <th>Path</th>
                <th>Status</th>
                <th>Duration</th>
              </tr>
            </thead>
            <tbody>
              {calls.map((call) => (
                <tr key={call.id}>
                  <td>{formatDateTime(call.at)}</td>
                  <td>{call.method}</td>
                  <td>
                    <code>{call.path}</code>
                  </td>
                  <td>
                    <Badge tone={call.ok ? "success" : "danger"}>
                      {call.status ?? "error"}
                    </Badge>
                  </td>
                  <td>{formatDuration(call.durationMs)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
