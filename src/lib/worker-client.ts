export interface PlotSeries {
  x: number[];
  y: number[];
}

export interface PlotResult {
  series: PlotSeries[];
  xLabel?: string;
  yLabel?: string;
  title?: string;
}

export interface CompleteResult {
  runId: number;
  duration: number;
  plots: PlotResult[];
  diagnostics: Array<{ message: string; severity?: string }>;
}

const WORKER_URL = '/worker-proxy.js';
const TIMEOUT_MS = 30_000;

let _runId = 0;

export function runInWorker(source: string): Promise<CompleteResult> {
  return new Promise((resolve, reject) => {
    const runId = ++_runId;
    let worker: Worker;

    try {
      worker = new Worker(WORKER_URL, { type: 'module' });
    } catch (e: any) {
      reject(new Error(`Failed to create worker: ${e.message}`));
      return;
    }

    const timer = setTimeout(() => {
      worker.terminate();
      reject(new Error('Worker timeout after 30s'));
    }, TIMEOUT_MS);

    worker.onmessage = (event) => {
      const msg = event.data;
      // Ignore output/clear-console messages; wait for complete
      if (msg.type !== 'complete' || msg.runId !== runId) return;

      clearTimeout(timer);
      worker.terminate();

      if (msg.stopped) {
        reject(new Error('Worker run was stopped before completion'));
        return;
      }
      if (msg.error) {
        reject(
          new Error(`Compute error: ${msg.error.message ?? JSON.stringify(msg.error)}`),
        );
        return;
      }

      // Normalise plots — MatLite PlotFigure shape may differ slightly
      const plots: PlotResult[] = (msg.plots ?? []).map((p: any) => ({
        series: (p.series ?? (p.data ? [{ x: p.data.x ?? [], y: p.data.y ?? [] }] : [])),
        xLabel: p.xLabel ?? p.xlabel ?? '',
        yLabel: p.yLabel ?? p.ylabel ?? '',
        title: p.title ?? '',
      }));

      resolve({
        runId: msg.runId,
        duration: msg.duration,
        plots,
        diagnostics: msg.diagnostics ?? [],
      });
    };

    worker.onerror = (err) => {
      clearTimeout(timer);
      worker.terminate();
      reject(new Error(`Worker error: ${err.message}`));
    };

    worker.postMessage({ type: 'run', runId, source });
  });
}
