import { useId, type RefObject } from 'react';
import { formatValue, valueRange, type ChartTrace, type SummaryStats } from '../lib/plot';

interface Props {
  trace: ChartTrace;
  stats: SummaryStats;
  svgRef: RefObject<SVGSVGElement | null>;
}

export default function InlineChart({ trace, stats, svgRef }: Props) {
  const gradientId = useId();
  const { x, y, xLabel, yLabel } = trace;

  const W = 440, H = 240;
  const mTop = 16, mRight = 12, mBottom = 44, mLeft = 50;
  const pW = W - mLeft - mRight;
  const pH = H - mTop - mBottom;

  const { min: xMin, max: xMax } = valueRange(x);
  const { min: yMin, max: yMax } = stats;
  const yPad = (yMax - yMin) * 0.12 || Math.abs(yMin) * 0.12 || 1;
  const yLo = yMin - yPad, yHi = yMax + yPad;

  const sx = (v: number) => mLeft + (xMax === xMin ? 0.5 : (v - xMin) / (xMax - xMin)) * pW;
  const sy = (v: number) => mTop + pH - ((v - yLo) / (yHi - yLo)) * pH;

  const pts = x.map((a, i) => `${sx(a).toFixed(1)},${sy(y[i]).toFixed(1)}`).join(' ');
  const zeroY = sy(0);
  const showZero = zeroY >= mTop && zeroY <= mTop + pH;

  const yTicks = Array.from({ length: 5 }, (_, i) => {
    const v = yLo + (i / 4) * (yHi - yLo);
    return { v, y: sy(v) };
  });

  // Thin out x ticks if too many (> 10)
  const xTickStep = x.length > 10 ? Math.ceil(x.length / 9) : 1;
  const xTicks = x
    .filter((_, i) => i % xTickStep === 0 || i === x.length - 1)
    .map(a => ({ v: a, x: sx(a) }));

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${W} ${H}`}
      style={{ width: '100%', height: 'auto', display: 'block' }}
      role="img"
      aria-label={`Line chart: ${xLabel || 'x'} vs ${yLabel || 'y'}, ${x.length} points`}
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
            {formatValue(v)}
          </text>
        </g>
      ))}

      {/* X ticks */}
      {xTicks.map(({ v, x }, i) => (
        <g key={i}>
          <line x1={x} y1={mTop + pH} x2={x} y2={mTop + pH + 3} stroke="#3A4F72" strokeWidth={1} />
          <text x={x} y={mTop + pH + 13} textAnchor="middle" fontSize={9} fill="#8FA0BC">
            {formatValue(v)}
          </text>
        </g>
      ))}

      {/* Gradient line fill */}
      <defs>
        <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%"   stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#A78BFA" />
        </linearGradient>
      </defs>

      {/* Data line */}
      <polyline points={pts} fill="none" stroke={`url(#${gradientId})`} strokeWidth={2.5} strokeLinejoin="round" />

      {/* Data dots */}
      {x.map((a, i) => (
        <circle key={i} cx={sx(a)} cy={sy(y[i])} r={3.5}
          fill={`url(#${gradientId})`} stroke="#090F1C" strokeWidth={1.5}>
          <title>{`(${formatValue(a)}, ${formatValue(y[i])})`}</title>
        </circle>
      ))}

      {/* Axis labels */}
      <text x={mLeft + pW / 2} y={H - 4} textAnchor="middle" fontSize={10} fill="#8FA0BC">
        {xLabel || 'x'}
      </text>
      <text x={11} y={mTop + pH / 2} textAnchor="middle" fontSize={10} fill="#8FA0BC"
        transform={`rotate(-90, 11, ${mTop + pH / 2})`}>
        {yLabel || 'y'}
      </text>
    </svg>
  );
}
