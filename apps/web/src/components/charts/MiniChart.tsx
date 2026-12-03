import { useEffect, useMemo, useRef, useState } from "react";
import type { MouseEvent as ReactMouseEvent, RefObject } from "react";
import {
  computeYDomain,
  computeYTicks,
  xTickIndexes,
  yPosition,
  type ChartDatum,
  type ChartSeriesDef,
  type ChartThresholdDef,
} from "./chartMath";

export type ChartSeries = ChartSeriesDef;
export type ChartThreshold = ChartThresholdDef;

type MiniChartProps = {
  data: ChartDatum[];
  xKey: string;
  type: "line" | "bar";
  series: ChartSeries[];
  height?: number;
  yDomain?: [number, number];
  thresholds?: ChartThreshold[];
  formatX?: (value: string) => string;
  formatY?: (value: number) => string;
  ariaLabel: string;
};

const PAD = { top: 12, right: 12, bottom: 26, left: 52 };
const DEFAULT_HEIGHT = 220;

function useContainerWidth(): [RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) setWidth(entry.contentRect.width);
    });
    observer.observe(el);
    setWidth(el.clientWidth);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

export function MiniChart({
  data,
  xKey,
  type,
  series,
  height = DEFAULT_HEIGHT,
  yDomain,
  thresholds = [],
  formatX = String,
  formatY = String,
  ariaLabel,
}: MiniChartProps) {
  const [containerRef, width] = useContainerWidth();
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);

  const plot = useMemo(
    () => computeYDomain(data, series, thresholds, yDomain),
    [data, series, thresholds, yDomain],
  );

  if (data.length === 0 || width === 0) {
    return <div ref={containerRef} style={{ height }} aria-hidden="true" />;
  }

  const innerW = Math.max(10, width - PAD.left - PAD.right);
  const innerH = height - PAD.top - PAD.bottom;
  const xFor = (index: number) =>
    data.length === 1 ? PAD.left + innerW / 2 : PAD.left + (index / (data.length - 1)) * innerW;
  const yFor = (value: number) => yPosition(value, plot.min, plot.max, innerH, PAD.top);

  const yTicks = computeYTicks(plot.min, plot.max);
  const xTickIndexesForData = xTickIndexes(data.length);

  const bandW = data.length > 1 ? innerW / (data.length - 1) : innerW;

  const handleMove = (event: ReactMouseEvent<SVGRectElement>) => {
    const rect = (event.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
    const x = event.clientX - rect.left - PAD.left;
    const index = Math.round((x / innerW) * (data.length - 1));
    setHoverIndex(Math.max(0, Math.min(data.length - 1, index)));
  };

  const hoverRow = hoverIndex === null ? null : data[hoverIndex];

  return (
    <div ref={containerRef}>
      <div className="row" style={{ justifyContent: "flex-end" }}>
        <button
          type="button"
          className="chart-toggle"
          aria-pressed={showTable}
          onClick={() => setShowTable((value) => !value)}
        >
          {showTable ? "View chart" : "View as table"}
        </button>
      </div>
      {showTable ? (
        <div className="table-wrap" style={{ maxHeight: height, overflow: "auto" }}>
          <table className="traces-table">
            <thead>
              <tr>
                <th scope="col">{xKey}</th>
                {series.map((s) => (
                  <th key={s.key} scope="col">
                    {s.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((row, index) => (
                <tr key={index}>
                  <td>{formatX(String(row[xKey] ?? ""))}</td>
                  {series.map((s) => (
                    <td key={s.key} className="mono">
                      {formatY(Number(row[s.key]) || 0)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div style={{ position: "relative", height }} role="img" aria-label={ariaLabel}>
          <svg width={width} height={height} style={{ display: "block" }}>
            {yTicks.map((tick) => (
              <g key={tick}>
                <line
                  x1={PAD.left}
                  x2={width - PAD.right}
                  y1={yFor(tick)}
                  y2={yFor(tick)}
                  stroke="#d9dee7"
                  strokeWidth={1}
                />
                <text
                  x={PAD.left - 6}
                  y={yFor(tick) + 3}
                  textAnchor="end"
                  fontSize={10}
                  fill="#5b6675"
                >
                  {formatY(tick)}
                </text>
              </g>
            ))}

            {xTickIndexesForData.map((index) => (
              <text
                key={index}
                x={xFor(index)}
                y={height - 8}
                textAnchor="middle"
                fontSize={10}
                fill="#5b6675"
              >
                {formatX(String(data[index]?.[xKey] ?? ""))}
              </text>
            ))}

            {thresholds.map((threshold) => (
              <g key={threshold.label}>
                <line
                  x1={PAD.left}
                  x2={width - PAD.right}
                  y1={yFor(threshold.value)}
                  y2={yFor(threshold.value)}
                  stroke={threshold.color ?? "#b91c1c"}
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                />
                <text
                  x={width - PAD.right - 2}
                  y={yFor(threshold.value) - 4}
                  textAnchor="end"
                  fontSize={10}
                  fill={threshold.color ?? "#b91c1c"}
                >
                  {threshold.label}
                </text>
              </g>
            ))}

            {type === "line"
              ? series.map((s) => {
                  const points = data
                    .map((row, index) => `${xFor(index)},${yFor(Number(row[s.key]) || 0)}`)
                    .join(" ");
                  return (
                    <polyline
                      key={s.key}
                      points={points}
                      fill="none"
                      stroke={s.color}
                      strokeWidth={2}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                  );
                })
              : series.map((s, seriesIndex) =>
                  data.map((row, index) => {
                    const value = Number(row[s.key]) || 0;
                    const barCount = series.length;
                    const barW = Math.max(1, (bandW * 0.7) / barCount);
                    const x = xFor(index) - (bandW * 0.7) / 2 + seriesIndex * barW;
                    const y = yFor(Math.max(value, plot.min));
                    const h = Math.max(0, yFor(plot.min) - y);
                    return (
                      <rect
                        key={`${s.key}-${index}`}
                        x={x}
                        y={y}
                        width={barW - 1}
                        height={h}
                        fill={s.color}
                        rx={2}
                      />
                    );
                  }),
                )}

            <rect
              x={PAD.left}
              y={PAD.top}
              width={innerW}
              height={innerH}
              fill="transparent"
              onMouseMove={handleMove}
              onMouseLeave={() => setHoverIndex(null)}
            />
            {hoverIndex !== null ? (
              <line
                x1={xFor(hoverIndex)}
                x2={xFor(hoverIndex)}
                y1={PAD.top}
                y2={PAD.top + innerH}
                stroke="#5b6675"
                strokeWidth={1}
                strokeDasharray="2 2"
              />
            ) : null}
          </svg>

          {hoverRow ? (
            <div
              className="mini-chart-tooltip"
              style={{
                position: "absolute",
                left: Math.min(width - 160, Math.max(0, xFor(hoverIndex ?? 0) - 70)),
                top: PAD.top,
              }}
            >
              <div className="mini-chart-tooltip__title">{formatX(String(hoverRow[xKey]))}</div>
              {series.map((s) => (
                <div key={s.key} className="mini-chart-tooltip__row">
                  <span className="mini-chart-tooltip__swatch" style={{ background: s.color }} />
                  {s.label}: {formatY(Number(hoverRow[s.key]) || 0)}
                </div>
              ))}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
