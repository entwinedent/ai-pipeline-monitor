const ROUTE_TITLES: ReadonlyArray<readonly [prefix: string, title: string]> = [
  ["/traces/", "Trace detail"],
  ["/live", "Live Feed"],
  ["/traces", "Traces"],
  ["/quality", "Quality"],
  ["/anomalies", "Anomalies"],
  ["/settings", "Settings"],
  ["/cost", "Cost"],
];

const APP_NAME = "AI Pipeline Monitor";

export function routeTitle(pathname: string): string {
  if (pathname === "/") {
    return `Overview — ${APP_NAME}`;
  }
  for (const [prefix, title] of ROUTE_TITLES) {
    if (pathname.startsWith(prefix)) {
      return `${title} — ${APP_NAME}`;
    }
  }
  return APP_NAME;
}
