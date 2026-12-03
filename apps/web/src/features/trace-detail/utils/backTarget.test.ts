import { describe, expect, it } from "vitest";
import { backLabel, resolveBackTarget } from "./backTarget";

describe("resolveBackTarget", () => {
  it("returns the originating path+search when router state carries it", () => {
    expect(resolveBackTarget({ from: "/traces?status=error&sortBy=cost" })).toBe(
      "/traces?status=error&sortBy=cost",
    );
    expect(resolveBackTarget({ from: "/live" })).toBe("/live");
    expect(resolveBackTarget({ from: "/quality?window=360" })).toBe("/quality?window=360");
  });

  it("falls back to /traces for deep links and malformed state", () => {
    expect(resolveBackTarget(null)).toBe("/traces");
    expect(resolveBackTarget(undefined)).toBe("/traces");
    expect(resolveBackTarget({})).toBe("/traces");
    expect(resolveBackTarget({ from: 42 })).toBe("/traces");
    expect(resolveBackTarget({ from: "https://evil.example" })).toBe("/traces");
    expect(resolveBackTarget({ from: "traces" })).toBe("/traces");
  });
});

describe("backLabel", () => {
  it("labels each known origin", () => {
    expect(backLabel("/live")).toBe("Back to live feed");
    expect(backLabel("/quality?window=60")).toBe("Back to quality");
    expect(backLabel("/traces?status=ok")).toBe("Back to traces");
  });
});
