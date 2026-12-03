import { describe, expect, it } from "vitest";
import { computeYDomain, computeYTicks, niceStep, xTickIndexes, yPosition } from "./chartMath";

describe("niceStep", () => {
  it("rounds raw steps up to 1/2/5/10 magnitudes", () => {
    expect(niceStep(10)).toBe(5);
    expect(niceStep(3)).toBe(1);
    expect(niceStep(0.4)).toBe(0.1);
    expect(niceStep(0)).toBe(1);
    expect(niceStep(-5)).toBe(1);
  });
});

describe("computeYDomain", () => {
  const series = [{ key: "v", label: "V", color: "#000" }];

  it("includes series values, thresholds, and zero floor", () => {
    const domain = computeYDomain([{ v: 10 }, { v: 30 }], series, [
      { value: 0.6, label: "threshold" },
    ]);
    // min floored at 0 minus 8% pad, max = 30 plus 8% pad
    expect(domain.min).toBeLessThan(0);
    expect(domain.max).toBeGreaterThan(30);
  });

  it("honours an explicit yDomain without padding", () => {
    const domain = computeYDomain([{ v: 5 }], series, [], [0, 1]);
    expect(domain).toEqual({ min: 0, max: 1 });
  });

  it("expands a degenerate range so the chart cannot divide by zero", () => {
    const domain = computeYDomain([{ v: 7 }, { v: 7 }], series, []);
    // all values equal 7 -> max becomes min+1 before padding
    expect(domain.max).toBeGreaterThan(domain.min);
    expect(Number.isFinite(domain.min)).toBe(true);
    expect(Number.isFinite(domain.max)).toBe(true);
  });

  it("keeps thresholds inside the domain even when data is flat", () => {
    const domain = computeYDomain([{ v: 0.9 }], series, [{ value: 0.6, label: "t" }]);
    expect(domain.min).toBeLessThanOrEqual(0.6);
    expect(domain.max).toBeGreaterThanOrEqual(0.9);
  });
});

describe("computeYTicks", () => {
  it("produces evenly spaced ticks covering the domain", () => {
    const ticks = computeYTicks(0, 10);
    expect(ticks[0]).toBeGreaterThanOrEqual(0);
    expect(ticks[ticks.length - 1]!).toBeLessThanOrEqual(10.000001);
    const step = ticks.length > 1 ? ticks[1]! - ticks[0]! : 0;
    expect(step).toBeGreaterThan(0);
    for (let i = 1; i < ticks.length; i++) {
      expect(ticks[i]! - ticks[i - 1]!).toBeCloseTo(step, 6);
    }
  });

  it("returns a single tick for a flat domain", () => {
    const ticks = computeYTicks(5, 5.000000001);
    expect(ticks.length).toBeGreaterThanOrEqual(1);
  });
});

describe("xTickIndexes", () => {
  it("spreads at most 6 ticks across the data", () => {
    const indexes = xTickIndexes(100);
    expect(indexes).toHaveLength(6);
    expect(indexes[0]).toBe(0);
    expect(indexes[indexes.length - 1]).toBe(99);
  });

  it("handles single-point and empty-ish data", () => {
    expect(xTickIndexes(1)).toEqual([0]);
    expect(xTickIndexes(3)).toEqual([0, 1, 2]);
  });
});

describe("yPosition", () => {
  it("maps domain min to the bottom of the plot and max to the top", () => {
    // innerH=100, padTop=10
    expect(yPosition(0, 0, 10, 100, 10)).toBeCloseTo(110);
    expect(yPosition(10, 0, 10, 100, 10)).toBeCloseTo(10);
    expect(yPosition(5, 0, 10, 100, 10)).toBeCloseTo(60);
  });

  it("places a threshold between min and max predictably", () => {
    const y = yPosition(0.6, 0, 1, 200, 12);
    expect(y).toBeGreaterThan(12);
    expect(y).toBeLessThan(212);
  });
});
