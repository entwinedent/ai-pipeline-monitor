import { describe, expect, it } from "vitest";
import { percentile } from "../../src/utils/percentile";

describe("percentile", () => {
  it("returns 0 for an empty list", () => {
    expect(percentile([], 50)).toBe(0);
  });

  it("returns the only value for a single-item list", () => {
    expect(percentile([42], 95)).toBe(42);
  });

  it("interpolates the median for an even-length list", () => {
    expect(percentile([1, 2, 3, 4], 50)).toBe(2.5);
  });

  it("interpolates high percentiles", () => {
    expect(percentile([1, 2, 3, 4], 95)).toBeCloseTo(3.85);
  });

  it("sorts unsorted input", () => {
    expect(percentile([4, 1, 3, 2], 50)).toBe(2.5);
  });

  it("clamps percentile bounds", () => {
    expect(percentile([1, 2, 3], 0)).toBe(1);
    expect(percentile([1, 2, 3], 100)).toBe(3);
  });
});
