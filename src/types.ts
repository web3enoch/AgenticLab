import type { WindTunnelTrace, SummaryStats } from './lib/wind-tunnel';

export type RunStep =
  | 'idle'
  | 'selecting'
  | 'computing'
  | 'explaining'
  | 'done'
  | 'error';

export interface ExperimentResult {
  script: string;
  trace: WindTunnelTrace;
  stats: SummaryStats;
  report: string;
  explanationUnavailable: boolean;
  isDemo: boolean;
  params?: { start_deg: number; end_deg: number; step_deg: number };
}

export interface ExperimentError {
  code:
    | 'missing_config'
    | 'quota_exhausted'
    | 'invalid_input'
    | 'compute_failure'
    | 'unsupported_experiment'
    | 'upstream_error';
  message: string;
}
