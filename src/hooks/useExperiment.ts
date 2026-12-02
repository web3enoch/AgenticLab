import { useState, useCallback } from 'react';
import {
  validateWindTunnelParams,
  generateWindTunnelScript,
  extractTrace,
  summaryStats,
  ValidationError,
} from '../lib/wind-tunnel';
import { runInWorker } from '../lib/worker-client';
import { mockToolSelectCall, mockExplainCall } from '../lib/mock-agent';
import type { RunStep, ExperimentResult, ExperimentError } from '../types';

const USE_MOCK = import.meta.env.VITE_USE_MOCK_AGENT === 'true';

export function useExperiment() {
  const [step, setStep] = useState<RunStep>('idle');
  const [result, setResult] = useState<ExperimentResult | null>(null);
  const [error, setError] = useState<ExperimentError | null>(null);

  const run = useCallback(async (prompt: string) => {
    setStep('selecting');
    setResult(null);
    setError(null);

    // ── Step 1: Tool selection ────────────────────────────────────────────────
    let toolCallArgs: { start_deg: number; end_deg: number; step_deg: number };
    try {
      let selectData: { tool_call?: { function?: { name?: string; arguments?: string } } };

      if (USE_MOCK) {
        selectData = mockToolSelectCall(prompt);
      } else {
        const res = await fetch('/api/select-tool', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt }),
        });
        selectData = await res.json();

        if (!res.ok) {
          const data = selectData as any;
          if (data.error === 'missing_config') {
            setError({
              code: 'missing_config',
              message: 'API not configured. Check your deployment environment.',
            });
            setStep('error');
            return;
          }
          if (data.error === 'quota_exhausted') {
            setError({
              code: 'quota_exhausted',
              message: 'Request limit reached. Try again later.',
            });
            setStep('error');
            return;
          }
          setError({
            code: 'upstream_error',
            message: (data as any).message ?? 'Unknown error from model.',
          });
          setStep('error');
          return;
        }
      }

      const toolCall = selectData?.tool_call;
      if (!toolCall || toolCall.function?.name !== 'wind_tunnel_sweep') {
        setError({
          code: 'unsupported_experiment',
          message:
            'AgenticLab currently supports one experiment: a wind-tunnel lift-coefficient sweep (angle of attack −8° to 8°). Try: "Plot lift coefficient from −6° to 6° in 2° steps."',
        });
        setStep('error');
        return;
      }

      toolCallArgs = JSON.parse(toolCall.function.arguments ?? '{}');
      validateWindTunnelParams(toolCallArgs);
    } catch (e: unknown) {
      if (e instanceof ValidationError) {
        setError({ code: 'invalid_input', message: e.message });
      } else {
        setError({
          code: 'upstream_error',
          message: e instanceof Error ? e.message : String(e),
        });
      }
      setStep('error');
      return;
    }

    // ── Step 2: Compute in MatLite worker ─────────────────────────────────────
    setStep('computing');
    const script = generateWindTunnelScript(toolCallArgs);

    let workerResult: Awaited<ReturnType<typeof runInWorker>>;
    try {
      workerResult = await runInWorker(script);
    } catch (e: unknown) {
      setError({
        code: 'compute_failure',
        message: `Computation failed: ${e instanceof Error ? e.message : String(e)}. The script is shown below for manual review.`,
      });
      setStep('error');
      return;
    }

    const trace = extractTrace(workerResult.plots);
    const stats = summaryStats(trace);

    // ── Step 3: Explain ───────────────────────────────────────────────────────
    setStep('explaining');
    const toolResult = { params: toolCallArgs, trace, stats, script };
    let report = '';
    let explanationUnavailable = false;

    try {
      if (USE_MOCK) {
        report = mockExplainCall(toolResult);
      } else {
        const res = await fetch('/api/explain', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt, toolResult }),
        });
        const data = await res.json();
        if (!res.ok || !data.report) {
          explanationUnavailable = true;
        } else {
          report = data.report;
        }
      }
    } catch {
      explanationUnavailable = true;
    }

    setResult({
      script,
      trace,
      stats,
      report,
      explanationUnavailable,
      isDemo: false,
      params: toolCallArgs,
    });
    setStep('done');

    // Debug log — remove before final submission
    console.group('[AgenticLab] Experiment result');
    console.log('Params:', toolCallArgs);
    console.log('Script:', script);
    console.log('Worker plots raw:', workerResult.plots);
    console.log('Trace alpha_deg:', trace.alpha_deg);
    console.log('Trace CL:', trace.CL);
    console.log('Stats:', stats);
    console.groupEnd();
  }, []);

  const loadDemo = useCallback(async () => {
    try {
      const res = await fetch('/demo/saved-result.json');
      if (!res.ok) return;
      const data = await res.json();
      setResult({ ...data, isDemo: true });
      setStep('done');
      setError(null);
    } catch {
      // Demo file not yet available — silently ignore
    }
  }, []);

  return { step, result, error, run, loadDemo };
}
