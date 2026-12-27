import type { Growth } from "@/lib/projects";

/* Clicks from Google Search, as a line through dated points. The small one
   labels only its two ends. */
export function ClicksChart({ clicks, large = false }: { clicks: Growth["clicks"]; large?: boolean }) {
  const [width, height] = large ? [720, 300] : [340, 150];
  const pad = large ? { left: 24, right: 44, top: 40, bottom: 40 } : { left: 16, right: 34, top: 34, bottom: 26 };
  const last = clicks.length - 1;
  const base = height - pad.bottom;
  const points = clicks.map((c) => ({
    ...c,
    x: pad.left + (c.day / clicks[last].day) * (width - pad.left - pad.right),
    // The scale runs a little past the last point.
    y: base - (c.clicks / 90) * (base - pad.top),
  }));
  const line = points.map(({ x, y }, i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="clicks-chart"
      role="img"
      aria-label={`Clicks from Google Search in the 28 days before each date: ${clicks.map((c) => `${c.date}, ${c.clicks}`).join("; ")}.`}
    >
      <path d={`M${pad.left} ${base}H${width - pad.right}`} stroke="#34363e" strokeWidth={1.5} />
      <path d={`${line}V${base}H${pad.left}Z`} fill="#542711" data-area />
      <path
        d={line}
        pathLength={1}
        fill="none"
        stroke="#ff7d39"
        strokeWidth={large ? 4 : 3.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        data-line
      />
      {points.map(({ date, clicks, x, y }, i) => {
        const end = i === 0 || i === last;
        return (
          <g key={date} fill="#f4f4f6">
            <circle
              cx={x}
              cy={y}
              r={end ? (large ? 7 : 5.5) : large ? 5 : 3}
              fill={end ? undefined : "#0b0c0f"}
              stroke="#ff7d39"
              strokeWidth={end ? 0 : 2.5}
            />
            {(large || end) && (
              <>
                <text x={x} y={y - (large ? 17 : 12)} textAnchor="middle" fontSize={end ? (large ? 28 : 24) : 18} fontWeight={700}>
                  {clicks}
                </text>
                <text
                  x={x}
                  y={height - (large ? 12 : 6)}
                  textAnchor={i || large ? "middle" : "start"}
                  fontSize={large ? 16 : 14}
                  fill="#b3b5be"
                >
                  {date}
                </text>
              </>
            )}
          </g>
        );
      })}
    </svg>
  );
}
