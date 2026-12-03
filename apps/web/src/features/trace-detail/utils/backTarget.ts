export function resolveBackTarget(state: unknown): string {
  const from = (state as { from?: unknown } | null)?.from;
  return typeof from === "string" && from.startsWith("/") ? from : "/traces";
}

export function backLabel(backTo: string): string {
  if (backTo.startsWith("/live")) {
    return "Back to live feed";
  }
  if (backTo.startsWith("/quality")) {
    return "Back to quality";
  }
  return "Back to traces";
}
