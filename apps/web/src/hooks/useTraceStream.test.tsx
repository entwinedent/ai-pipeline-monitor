import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import type { TraceStreamClient, TraceStreamState } from "../lib/stream";
import { useTraceStream } from "./useTraceStream";

const start = vi.fn();
const destroy = vi.fn();
const pause = vi.fn();
const resume = vi.fn();

const state: TraceStreamState = {
  traces: [],
  events: [],
  paused: false,
  pendingCount: 0,
  droppedCount: 0,
  status: "live",
  lastEventId: 0,
};

vi.mock("../lib/stream", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/stream")>();
  return {
    ...actual,
    createStreamClient: vi.fn(
      () =>
        ({
          start,
          destroy,
          pause,
          resume,
          subscribe: vi.fn(() => () => undefined),
          getState: () => state,
        }) as unknown as TraceStreamClient,
    ),
  };
});

describe("useTraceStream", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("starts the client on mount and destroys it on unmount", () => {
    const { unmount } = renderHook(() => useTraceStream("/api/stream"));
    expect(start).toHaveBeenCalledTimes(1);
    expect(destroy).not.toHaveBeenCalled();
    unmount();
    expect(destroy).toHaveBeenCalledTimes(1);
  });

  it("exposes pause/resume and stream state", () => {
    const { result } = renderHook(() => useTraceStream());
    expect(result.current.state.status).toBe("live");
    result.current.pause();
    result.current.resume();
    expect(pause).toHaveBeenCalled();
    expect(resume).toHaveBeenCalled();
  });
});
