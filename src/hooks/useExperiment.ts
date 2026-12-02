import { useCallback, useRef, useState } from 'react';
import { extractTrace, summaryStats, type ChartTrace } from '../lib/plot';
import { runInWorker } from '../lib/worker-client';
import type { ExperimentError, ExperimentRun, ExperimentState } from '../types';

class RequestError extends Error {
  readonly code: ExperimentError['code'];

  constructor(code: ExperimentError['code'], message: string) {
    super(message);
    this.code = code;
  }
}

async function postModelRequest(path: string, body: object) {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
  }).catch(() => {
    throw new RequestError('upstream_error', 'Could not reach the experiment service. Try again.');
  });

  const data: Record<string, unknown> | null = await response.json().catch(() => null);
  if (!response.ok) {
    const code = data?.error;
    throw new RequestError(
      code === 'missing_config' || code === 'quota_exhausted' || code === 'invalid_input' || code === 'script_unavailable'
        ? code
        : 'upstream_error',
      typeof data?.message === 'string' ? data.message : `The experiment service returned HTTP ${response.status}.`,
    );
  }
  if (!data || typeof data !== 'object') {
    throw new RequestError('upstream_error', 'The experiment service returned an unreadable response.');
  }
  return data;
}

export function useExperiment() {
  const [runs, setRuns] = useState<ExperimentRun[]>([]);
  const running = useRef(false);

  const run = useCallback(async (prompt: string) => {
    if (running.current) return;
    running.current = true;
    setRuns(previous => [...previous, { prompt, step: 'selecting' }]);

    const update = (state: ExperimentState) => {
      setRuns(previous => [...previous.slice(0, -1), { prompt, ...state }]);
    };

    try {
      const { script, requestId, model, source } = await postModelRequest('/api/select-tool', { prompt });
      if (typeof script !== 'string' || !script.trim()) {
        throw new RequestError('upstream_error', 'The experiment service returned no executable script.');
      }

      update({ step: 'computing' });
      let trace: ChartTrace;
      try {
        console.info('[AgenticLab] Sending script to MatLite', { requestId, model, source });
        const result = await runInWorker(script);
        trace = extractTrace(result.plots);
      } catch (error) {
        update({
          step: 'error',
          error: { code: 'compute_failure', message: error instanceof Error ? error.message : String(error), script },
        });
        return;
      }

      const stats = summaryStats(trace);
      update({ step: 'explaining' });
      let report = '';
      let explanationError: string | undefined;
      try {
        const data = await postModelRequest('/api/explain', { prompt, toolResult: { trace, stats, script } });
        if (typeof data.report !== 'string' || !data.report.trim()) {
          throw new RequestError('upstream_error', 'The model returned no lab report.');
        }
        report = data.report;
      } catch (error) {
        explanationError = error instanceof Error ? error.message : String(error);
      }
      update({ step: 'done', result: { script, trace, stats, report, explanationError } });
    } catch (error) {
      update({
        step: 'error',
        error: {
          code: error instanceof RequestError ? error.code : 'upstream_error',
          message: error instanceof Error ? error.message : String(error),
        },
      });
    } finally {
      running.current = false;
    }
  }, []);

  return { runs, run };
}
