import type { RunStep, ExperimentError } from '../types';

interface Props {
  step: RunStep;
  error: ExperimentError | null;
}

const STEP_LABELS: Record<RunStep, string> = {
  idle: '',
  selecting: 'Selecting tool…',
  computing: 'Computing…',
  explaining: 'Explaining…',
  done: '',
  error: '',
};

export default function RunStatus({ step, error }: Props) {
  if (step === 'idle' || step === 'done') return null;

  if (step === 'error' && error) {
    return (
      <div className="run-status run-status--error" role="alert">
        <span className="status-icon">⚠</span>
        <div className="status-body">
          <strong>
            {error.code === 'missing_config' && 'Configuration error'}
            {error.code === 'quota_exhausted' && 'Quota reached'}
            {error.code === 'invalid_input' && 'Invalid input'}
            {error.code === 'compute_failure' && 'Computation failed'}
            {error.code === 'unsupported_experiment' && 'Experiment not supported'}
            {error.code === 'upstream_error' && 'Service error'}
          </strong>
          <p>{error.message}</p>
        </div>
      </div>
    );
  }

  if (step === 'selecting' || step === 'computing' || step === 'explaining') {
    return (
      <div className="run-status run-status--running" role="status" aria-live="polite">
        <span className="spinner" aria-hidden="true" />
        <span>{STEP_LABELS[step]}</span>
      </div>
    );
  }

  return null;
}
