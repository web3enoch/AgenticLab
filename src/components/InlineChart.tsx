import type { RefObject } from 'react';
import type { WindTunnelTrace, SummaryStats } from '../lib/wind-tunnel';

interface Props {
  trace: WindTunnelTrace;
  stats: SummaryStats;
  svgRef: RefObject<SVGSVGElement | null>;
}

export default function InlineChart({ trace, svgRef }: Props) {
  const { alpha_deg, CL, xLabel, yLabel } = trace;

  if (alpha_deg.length === 0) {
    return <p style={{ color: 'var(--muted)', fontSize: '0.82rem', padding: '8px 0' }}>No data.</p>;
  }

  const W = 440, H = 240;
  const mTop = 16, mRight = 12, mBottom = 44, mLeft = 50;
  const pW = W - mLeft - mRight;
  const pH = H - mTop - mBottom;

  const xMin = Math.min(...alpha_deg), xMax = Math.max(...alpha_deg);
  const yMin = Math.min(...CL),        yMax = Math.max(...CL);
  const yPad = (yMax - yMin) * 0.12 || 0.12;
  const yLo = yMin - yPad, yHi = yMax + yPad;

  const sx = (v: number) => mLeft + ((v - xMin) / (xMax - xMin || 1)) * pW;
  const sy = (v: number) => mTop + pH - ((v - yLo) / (yHi - yLo)) * pH;

  const pts = alpha_deg.map((a, i) => `${sx(a).toFixed(1)},${sy(CL[i]).toFixed(1)}`).join(' ');
  const zeroY = sy(0);
  const showZero = zeroY >= mTop && zeroY <= mTop + pH;

  const yTicks = Array.from({ length: 5 }, (_, i) => {
    const v = yLo + (i / 4) * (yHi - yLo);
    return { v, y: sy(v) };
  });

  // Thin out x ticks if too many (> 10)
  const xTickStep = alpha_deg.length > 10 ? Math.ceil(alpha_deg.length / 9) : 1;
  const xTicks = alpha_deg
    .filter((_, i) => i % xTickStep === 0 || i === alpha_deg.length - 1)
    .map(a => ({ v: a, x: sx(a) }));

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${W} ${H}`}
      style={{ width: '100%', height: 'auto', display: 'block' }}
      role="img"
      aria-label={`Line chart: ${xLabel || 'x'} vs ${yLabel || 'y'}, ${alpha_deg.length} points`}
    >
      {/* Background */}
      <rect width={W} height={H} fill="#090F1C" />
      {/* Plot area */}
      <rect x={mLeft} y={mTop} width={pW} height={pH} fill="#0D1626" stroke="#1F2A44" strokeWidth={1} />

      {/* Zero line */}
      {showZero && (
        <line x1={mLeft} y1={zeroY} x2={mLeft + pW} y2={zeroY}
          stroke="#2A3A5C" strokeWidth={1} strokeDasharray="4 3" />
      )}

      {/* Y gridlines + ticks */}
      {yTicks.map(({ v, y }, i) => (
        <g key={i}>
          <line x1={mLeft} y1={y} x2={mLeft + pW} y2={y} stroke="#1A2440" strokeWidth={1} />
          <line x1={mLeft - 3} y1={y} x2={mLeft} y2={y} stroke="#3A4F72" strokeWidth={1} />
          <text x={mLeft - 5} y={y} textAnchor="end" dominantBaseline="middle"
            fontSize={9} fill="#8FA0BC">
            {v.toFixed(2)}
          </text>
        </g>
      ))}

      {/* X ticks */}
      {xTicks.map(({ v, x }, i) => (
        <g key={i}>
          <line x1={x} y1={mTop + pH} x2={x} y2={mTop + pH + 3} stroke="#3A4F72" strokeWidth={1} />
          <text x={x} y={mTop + pH + 13} textAnchor="middle" fontSize={9} fill="#8FA0BC">
            {v}°
          </text>
        </g>
      ))}

      {/* Gradient line fill */}
      <defs>
        <linearGradient id="lineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%"   stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#A78BFA" />
        </linearGradient>
      </defs>

      {/* Data line */}
      <polyline points={pts} fill="none" stroke="url(#lineGrad)" strokeWidth={2.5} strokeLinejoin="round" />

      {/* Data dots */}
      {alpha_deg.map((a, i) => (
        <circle key={i} cx={sx(a)} cy={sy(CL[i])} r={3.5}
          fill="url(#lineGrad)" stroke="#090F1C" strokeWidth={1.5}>
          <title>{`α=${a}°  CL=${CL[i].toFixed(4)}`}</title>
        </circle>
      ))}

      {/* Axis labels */}
      <text x={mLeft + pW / 2} y={H - 4} textAnchor="middle" fontSize={10} fill="#8FA0BC">
        {xLabel || 'Angle of attack (deg)'}
      </text>
      <text x={11} y={mTop + pH / 2} textAnchor="middle" fontSize={10} fill="#8FA0BC"
        transform={`rotate(-90, 11, ${mTop + pH / 2})`}>
        {yLabel || 'Lift coefficient CL'}
      </text>
    </svg>
  );
}
