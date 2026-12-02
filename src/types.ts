import type { ChartTrace, SummaryStats } from './lib/plot';

export interface ExperimentResult {
  script: string;
  trace: ChartTrace;
  stats: SummaryStats;
  report: string;
  explanationError?: string;
}

export interface ExperimentError {
  code:
    | 'missing_config'
    | 'quota_exhausted'
    | 'invalid_input'
    | 'compute_failure'
    | 'script_unavailable'
    | 'upstream_error';
  message: string;
  script?: string;
}

export type ExperimentState =
  | { step: 'selecting' | 'computing' | 'explaining' }
  | { step: 'done'; result: ExperimentResult }
  | { step: 'error'; error: ExperimentError };

export type ExperimentRun = ExperimentState & { prompt: string };
