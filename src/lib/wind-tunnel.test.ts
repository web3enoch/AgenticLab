import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  validateWindTunnelParams,
  generateWindTunnelScript,
  extractTrace,
  summaryStats,
  ValidationError,
} from './wind-tunnel.js';

describe('validateWindTunnelParams', () => {
  it('passes for valid params (−6, 6, 2)', () => {
    assert.doesNotThrow(() =>
      validateWindTunnelParams({ start_deg: -6, end_deg: 6, step_deg: 2 }),
    );
  });

  it('throws for start_deg = −9 (below −8)', () => {
    assert.throws(
      () => validateWindTunnelParams({ start_deg: -9, end_deg: 6, step_deg: 2 }),
      (e: Error) => e instanceof ValidationError && /−8/.test(e.message),
    );
  });

  it('throws for end_deg = 9 (above 8)', () => {
    assert.throws(
      () => validateWindTunnelParams({ start_deg: -6, end_deg: 9, step_deg: 2 }),
      (e: Error) => e instanceof ValidationError && /8/.test(e.message),
    );
  });

  it('throws when end_deg <= start_deg', () => {
    assert.throws(
      () => validateWindTunnelParams({ start_deg: 4, end_deg: 2, step_deg: 1 }),
      ValidationError,
    );
  });

  it('throws when end_deg === start_deg', () => {
    assert.throws(
      () => validateWindTunnelParams({ start_deg: 4, end_deg: 4, step_deg: 1 }),
      ValidationError,
    );
  });

  it('throws for step_deg = 0', () => {
    assert.throws(
      () => validateWindTunnelParams({ start_deg: -6, end_deg: 6, step_deg: 0 }),
      (e: Error) => e instanceof ValidationError && /positive/.test(e.message),
    );
  });

  it('throws for step_deg negative', () => {
    assert.throws(
      () => validateWindTunnelParams({ start_deg: -6, end_deg: 6, step_deg: -1 }),
      ValidationError,
    );
  });

  it('throws for >41 samples (step=0.1, range=8)', () => {
    // (8 - (-8)) / 0.1 + 1 = 161 samples
    assert.throws(
      () => validateWindTunnelParams({ start_deg: -8, end_deg: 8, step_deg: 0.1 }),
      (e: Error) => e instanceof ValidationError && /41/.test(e.message),
    );
  });

  it('passes for exactly 41 samples (−8, 8, 0.4)', () => {
    // (8 - (-8)) / 0.4 + 1 = 41
    assert.doesNotThrow(() =>
      validateWindTunnelParams({ start_deg: -8, end_deg: 8, step_deg: 0.4 }),
    );
  });

  it('throws for non-finite input (NaN)', () => {
    assert.throws(
      () => validateWindTunnelParams({ start_deg: NaN, end_deg: 6, step_deg: 2 }),
      ValidationError,
    );
  });
});

describe('generateWindTunnelScript', () => {
  it('contains correct alpha_deg line for (−6, 6, 2)', () => {
    const script = generateWindTunnelScript({ start_deg: -6, end_deg: 6, step_deg: 2 });
    assert.ok(
      script.includes('alpha_deg = -6:2:6'),
      `Expected 'alpha_deg = -6:2:6' in:\n${script}`,
    );
  });

  it('contains the thin-airfoil comment', () => {
    const script = generateWindTunnelScript({ start_deg: -6, end_deg: 6, step_deg: 2 });
    assert.ok(script.includes('Thin-airfoil approximation'));
  });

  it('contains CL = 2 * pi * alpha_rad', () => {
    const script = generateWindTunnelScript({ start_deg: -6, end_deg: 6, step_deg: 2 });
    assert.ok(script.includes('CL = 2 * pi * alpha_rad'));
  });
});

describe('summaryStats', () => {
  it('returns atZero = 0 for a symmetric trace through origin', () => {
    const alpha_deg = [-6, -4, -2, 0, 2, 4, 6];
    const CL = alpha_deg.map((a) => (2 * Math.PI * a * Math.PI) / 180);
    const trace = { alpha_deg, CL, xLabel: '', yLabel: '' };
    const stats = summaryStats(trace);
    assert.ok(
      Math.abs(stats.atZero ?? 1) < 1e-10,
      `Expected atZero ≈ 0, got ${stats.atZero}`,
    );
  });

  it('returns null atZero when 0° is not in range', () => {
    const alpha_deg = [2, 4, 6];
    const CL = [0.2, 0.4, 0.6];
    const trace = { alpha_deg, CL, xLabel: '', yLabel: '' };
    const stats = summaryStats(trace);
    assert.strictEqual(stats.atZero, null);
  });

  it('returns empty stats for empty trace', () => {
    const stats = summaryStats({ alpha_deg: [], CL: [], xLabel: '', yLabel: '' });
    assert.strictEqual(stats.min, 0);
    assert.strictEqual(stats.max, 0);
    assert.strictEqual(stats.atZero, null);
  });
});

describe('extractTrace', () => {
  it('extracts x and y from first series of first plot', () => {
    const plots = [
      {
        series: [{ x: [-6, -4, -2, 0, 2, 4, 6], y: [-0.66, -0.44, -0.22, 0, 0.22, 0.44, 0.66] }],
        xLabel: 'Angle of attack (deg)',
        yLabel: 'Lift coefficient CL',
      },
    ];
    const trace = extractTrace(plots);
    assert.deepStrictEqual(trace.alpha_deg, plots[0].series[0].x);
    assert.deepStrictEqual(trace.CL, plots[0].series[0].y);
  });

  it('returns empty arrays for no plots', () => {
    const trace = extractTrace([]);
    assert.deepStrictEqual(trace.alpha_deg, []);
    assert.deepStrictEqual(trace.CL, []);
  });
});
