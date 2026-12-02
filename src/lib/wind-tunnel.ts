import type { CompleteResult } from './worker-client';

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export interface WindTunnelParams {
  start_deg: number;
  end_deg: number;
  step_deg: number;
}

export interface WindTunnelTrace {
  alpha_deg: number[];
  CL: number[];
  xLabel: string;
  yLabel: string;
}

export interface SummaryStats {
  min: number;
  max: number;
  atZero: number | null; // CL at alpha=0, or null if 0° is not in the range
}

export function validateWindTunnelParams(p: WindTunnelParams): void {
  if (!isFinite(p.start_deg) || !isFinite(p.end_deg) || !isFinite(p.step_deg)) {
    throw new ValidationError(
      'start_deg, end_deg, and step_deg must all be finite numbers',
    );
  }
  if (p.start_deg < -8 || p.start_deg > 8) {
    throw new ValidationError(
      `start_deg must be between −8 and 8 (got ${p.start_deg})`,
    );
  }
  if (p.end_deg < -8 || p.end_deg > 8) {
    throw new ValidationError(
      `end_deg must be between −8 and 8 (got ${p.end_deg})`,
    );
  }
  if (p.end_deg <= p.start_deg) {
    throw new ValidationError(
      `end_deg (${p.end_deg}) must be greater than start_deg (${p.start_deg})`,
    );
  }
  if (p.step_deg <= 0) {
    throw new ValidationError(`step_deg must be positive (got ${p.step_deg})`);
  }
  const samples = Math.round((p.end_deg - p.start_deg) / p.step_deg) + 1;
  if (samples > 41) {
    throw new ValidationError(
      `Parameters would produce ${samples} samples; maximum is 41`,
    );
  }
}

export function generateWindTunnelScript(p: WindTunnelParams): string {
  return `% AgenticLab — Wind Tunnel Simulation
% Thin-airfoil approximation: CL = 2*pi*alpha (alpha in radians)
% Simplified model — valid for symmetric airfoil below stall (~12 deg)
% Parameters: start=${p.start_deg} deg, end=${p.end_deg} deg, step=${p.step_deg} deg

alpha_deg = ${p.start_deg}:${p.step_deg}:${p.end_deg};
alpha_rad = alpha_deg * (pi / 180);
CL = 2 * pi * alpha_rad;

figure;
plot(alpha_deg, CL, '-o');
xlabel('Angle of attack (deg)');
ylabel('Lift coefficient CL');
title('Wind Tunnel: CL vs Angle of Attack');
grid on;
`;
}

export function extractTrace(plots: CompleteResult['plots']): WindTunnelTrace {
  const first = plots[0];
  const series = first?.series?.[0];
  return {
    alpha_deg: series?.x ?? [],
    CL: series?.y ?? [],
    xLabel: first?.xLabel ?? 'Angle of attack (deg)',
    yLabel: first?.yLabel ?? 'Lift coefficient CL',
  };
}

export function summaryStats(trace: WindTunnelTrace): SummaryStats {
  const { alpha_deg, CL } = trace;
  if (CL.length === 0) return { min: 0, max: 0, atZero: null };
  const min = Math.min(...CL);
  const max = Math.max(...CL);
  const zeroIdx = alpha_deg.findIndex((a) => Math.abs(a) < 1e-9);
  const atZero = zeroIdx >= 0 ? CL[zeroIdx] : null;
  return { min, max, atZero };
}
