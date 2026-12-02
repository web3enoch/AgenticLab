import type { PlotResult, PlotSeries } from './worker-client';

export interface ChartTrace extends PlotSeries {
  xLabel: string;
  yLabel: string;
  title: string;
}

export interface SummaryStats {
  min: number;
  max: number;
  atZero: number | null;
}

export function extractTrace(plots: PlotResult[]): ChartTrace {
  const plot = plots[0];
  const series = plot?.series[0];
  if (!series || !series.x.length || series.x.length !== series.y.length
    || !series.x.every(Number.isFinite) || !series.y.every(Number.isFinite)) {
    throw new Error('The script did not produce a line plot with finite x and y values.');
  }

  return {
    x: series.x,
    y: series.y,
    xLabel: plot.xLabel ?? '',
    yLabel: plot.yLabel ?? '',
    title: plot.title ?? '',
  };
}

export function valueRange(values: number[]) {
  let min = Infinity;
  let max = -Infinity;
  for (const value of values) {
    min = Math.min(min, value);
    max = Math.max(max, value);
  }
  return { min, max };
}

export function summaryStats({ x, y }: ChartTrace): SummaryStats {
  return { ...valueRange(y), atZero: y[x.indexOf(0)] ?? null };
}

export function formatValue(value: number): string {
  return Number(value.toPrecision(5)).toString();
}
