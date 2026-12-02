import type { RefObject } from 'react';
import type { WindTunnelTrace, SummaryStats } from '../lib/wind-tunnel';

interface Props {
  trace: WindTunnelTrace;
  stats: SummaryStats;
  isDemo: boolean;
  params?: { start_deg: number; end_deg: number; step_deg: number };
  svgRef: RefObject<SVGSVGElement | null>;
}

export default function ChartPanel({ trace, stats, isDemo, params, svgRef }: Props) {
  const { alpha_deg, CL, xLabel, yLabel } = trace;

  if (alpha_deg.length === 0) {
    return (
      <div className="chart-panel chart-panel--empty">
        <p>No data to display.</p>
      </div>
    );
  }

  // ── Layout constants ─────────────────────────────────────────────────────
  const W = 480;
  const H = 300;
  const marginTop = 24;
  const marginRight = 20;
  const marginBottom = 52;
  const marginLeft = 56;
  const plotW = W - marginLeft - marginRight;
  const plotH = H - marginTop - marginBottom;

  const xMin = Math.min(...alpha_deg);
  const xMax = Math.max(...alpha_deg);
  const yMin = Math.min(...CL);
  const yMax = Math.max(...CL);

  // Add 10% padding on y axis
  const yPad = (yMax - yMin) * 0.1 || 0.1;
  const yLo = yMin - yPad;
  const yHi = yMax + yPad;

  const toSvgX = (v: number) =>
    marginLeft + ((v - xMin) / (xMax - xMin || 1)) * plotW;
  const toSvgY = (v: number) =>
    marginTop + plotH - ((v - yLo) / (yHi - yLo)) * plotH;

  // Build polyline points
  const points = alpha_deg
    .map((a, i) => `${toSvgX(a)},${toSvgY(CL[i])}`)
    .join(' ');

  // Zero line (y = 0)
  const zeroY = toSvgY(0);
  const showZeroLine = zeroY >= marginTop && zeroY <= marginTop + plotH;

  // Y axis ticks — 5 evenly spaced
  const yTicks = Array.from({ length: 5 }, (_, i) => {
    const v = yLo + (i / 4) * (yHi - yLo);
    return { v, y: toSvgY(v) };
  });

  // X axis ticks — use actual data points
  const xTicks = alpha_deg.map((a) => ({ v: a, x: toSvgX(a) }));

  return (
    <div className="chart-panel">
      <div className="chart-header">
        <h2 className="chart-title">Wind Tunnel: CL vs Angle of Attack</h2>
        {isDemo && (
          <span className="demo-badge" aria-label="Demo result">
            Demo result
          </span>
        )}
      </div>
      {params && (
        <p className="chart-params">
          Model chose: {params.start_deg}° to {params.end_deg}° in {params.step_deg}° steps
          ({Math.round((params.end_deg - params.start_deg) / params.step_deg) + 1} points)
        </p>
      )}

      <div className="chart-container">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`Line chart of lift coefficient vs angle of attack. ${alpha_deg.length} data points from ${xMin}° to ${xMax}°.`}
          style={{ width: '100%', height: 'auto', display: 'block' }}
        >
          {/* Background */}
          <rect x={0} y={0} width={W} height={H} fill="white" />

          {/* Plot area border */}
          <rect
            x={marginLeft}
            y={marginTop}
            width={plotW}
            height={plotH}
            fill="#f8f9fa"
            stroke="#dee2e6"
            strokeWidth={1}
          />

          {/* Zero line */}
          {showZeroLine && (
            <line
              x1={marginLeft}
              y1={zeroY}
              x2={marginLeft + plotW}
              y2={zeroY}
              stroke="#adb5bd"
              strokeWidth={1}
              strokeDasharray="4 2"
            />
          )}

          {/* Y axis ticks and labels */}
          {yTicks.map(({ v, y }, i) => (
            <g key={i}>
              <line
                x1={marginLeft - 4}
                y1={y}
                x2={marginLeft}
                y2={y}
                stroke="#6c757d"
                strokeWidth={1}
              />
              <text
                x={marginLeft - 7}
                y={y}
                textAnchor="end"
                dominantBaseline="middle"
                fontSize={10}
                fill="#495057"
              >
                {v.toFixed(2)}
              </text>
            </g>
          ))}

          {/* X axis ticks and labels */}
          {xTicks.map(({ v, x }, i) => (
            <g key={i}>
              <line
                x1={x}
                y1={marginTop + plotH}
                x2={x}
                y2={marginTop + plotH + 4}
                stroke="#6c757d"
                strokeWidth={1}
              />
              <text
                x={x}
                y={marginTop + plotH + 16}
                textAnchor="middle"
                fontSize={10}
                fill="#495057"
              >
                {v}°
              </text>
            </g>
          ))}

          {/* Data line */}
          <polyline
            points={points}
            fill="none"
            stroke="#0d6efd"
            strokeWidth={2}
            strokeLinejoin="round"
          />

          {/* Data points */}
          {alpha_deg.map((a, i) => (
            <circle
              key={i}
              cx={toSvgX(a)}
              cy={toSvgY(CL[i])}
              r={4}
              fill="#0d6efd"
              stroke="white"
              strokeWidth={1.5}
            >
              <title>{`α=${a}°, CL=${CL[i].toFixed(4)}`}</title>
            </circle>
          ))}

          {/* X axis label */}
          <text
            x={marginLeft + plotW / 2}
            y={H - 6}
            textAnchor="middle"
            fontSize={11}
            fill="#343a40"
          >
            {xLabel || 'Angle of attack (deg)'}
          </text>

          {/* Y axis label */}
          <text
            x={12}
            y={marginTop + plotH / 2}
            textAnchor="middle"
            fontSize={11}
            fill="#343a40"
            transform={`rotate(-90, 12, ${marginTop + plotH / 2})`}
          >
            {yLabel || 'Lift coefficient CL'}
          </text>
        </svg>
      </div>

      <div className="chart-stats">
        <span>CL range: {stats.min.toFixed(3)} to {stats.max.toFixed(3)}</span>
        {stats.atZero !== null && (
          <span> · CL at 0°: {Math.abs(stats.atZero) < 1e-9 ? '0.000' : stats.atZero.toFixed(3)}</span>
        )}
        <span> · {alpha_deg.length} points</span>
      </div>
    </div>
  );
}
