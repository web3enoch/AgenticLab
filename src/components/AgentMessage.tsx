import { useRef, useState } from 'react';
import type { RunStep, ExperimentResult, ExperimentError } from '../types';
import InlineChart from './InlineChart';

interface Props {
  step: RunStep;
  result: ExperimentResult | null;
  error: ExperimentError | null;
  isLatest: boolean;
}

// ── Progress timeline ──────────────────────────────────────────────────────
const STEPS: { key: RunStep; label: string }[] = [
  { key: 'selecting',  label: 'Thinking'           },
  { key: 'computing',  label: 'Writing script'      },
  { key: 'computing',  label: 'Running in MatLite'  },
  { key: 'explaining', label: 'Writing report'      },
];

function getStepIndex(step: RunStep): number {
  if (step === 'selecting')  return 0;
  if (step === 'computing')  return 2;  // covers both script + MatLite
  if (step === 'explaining') return 3;
  return 4; // done / error
}

function TimelineStep({
  label,
  status,
}: {
  label: string;
  status: 'done' | 'active' | 'wait';
}) {
  return (
    <div className="timeline-step">
      <div className={`step-icon step-icon--${status}`}>
        {status === 'done'   && <span>✓</span>}
        {status === 'active' && <div className="dot-spin" />}
      </div>
      <span className={`step-label step-label--${status}`}>{label}</span>
    </div>
  );
}

// ── Report parser ──────────────────────────────────────────────────────────
function parseReport(text: string) {
  const labels = ['Objective', 'Method', 'Result', 'Limitation'];
  const sections: { heading: string; body: string }[] = [];
  for (let i = 0; i < labels.length; i++) {
    const pat = new RegExp(`\\*{0,2}${labels[i]}:?\\*{0,2}:?`, 'i');
    const start = text.search(pat);
    if (start === -1) continue;
    const nextPat = labels[i + 1]
      ? new RegExp(`\\*{0,2}${labels[i + 1]}:?\\*{0,2}:?`, 'i')
      : null;
    const end = nextPat ? (() => { const s = text.search(nextPat); return s > start ? s : text.length; })() : text.length;
    const body = text.slice(start, end).replace(pat, '').trim();
    sections.push({ heading: labels[i], body });
  }
  if (sections.length === 0 && text.trim()) {
    sections.push({ heading: 'Report', body: text.trim() });
  }
  return sections;
}

// ── Main component ─────────────────────────────────────────────────────────
export default function AgentMessage({ step, result, error, isLatest }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const downloadRef = useRef<HTMLAnchorElement>(null);
  const [pdfState, setPdfState] = useState<'idle' | 'generating'>('idle');

  const handlePDF = async () => {
    if (!result) return;
    setPdfState('generating');
    try {
      const { buildPDF } = await import('../lib/pdf-export');
      const svgEl = svgRef.current;
      if (!svgEl) { setPdfState('idle'); return; }
      const blob = await buildPDF(result.trace, result.stats, result.script, result.report, svgEl);
      const url = URL.createObjectURL(blob);
      const a = downloadRef.current!;
      a.href = url;
      a.download = `agenticlab-report-${new Date().toISOString().slice(0, 10)}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5_000);
    } catch (e) {
      console.error('PDF error:', e);
    } finally {
      setPdfState('idle');
    }
  };

  // ── Error state ────────────────────────────────────────────────────────
  if ((step === 'error' || (!isLatest && error)) && error) {
    return (
      <div className="message message--agent">
        <div className="error-bubble">
          <div className="error-title">
            {error.code === 'missing_config'        && 'Configuration error'}
            {error.code === 'quota_exhausted'        && 'Quota reached'}
            {error.code === 'invalid_input'          && 'Invalid input'}
            {error.code === 'compute_failure'        && 'Computation failed'}
            {error.code === 'unsupported_experiment' && 'Not supported yet'}
            {error.code === 'upstream_error'         && 'Service error'}
          </div>
          <div className="error-body">{error.message}</div>
        </div>
      </div>
    );
  }

  // ── Running: show progress timeline ───────────────────────────────────
  if (isLatest && (step === 'selecting' || step === 'computing' || step === 'explaining')) {
    const activeIdx = getStepIndex(step);
    return (
      <div className="message message--agent" style={{ width: '100%', maxWidth: '100%' }}>
        <div className="bubble bubble--agent">
          <div className="progress-timeline">
            {STEPS.map((s, i) => {
              const status = i < activeIdx ? 'done' : i === activeIdx ? 'active' : 'wait';
              return <TimelineStep key={i} label={s.label} status={status} />;
            })}
          </div>
        </div>
      </div>
    );
  }

  // ── Done: show result ──────────────────────────────────────────────────
  if (result && (!isLatest || step === 'done')) {
    const sections = parseReport(result.report);
    return (
      <div className="message message--agent" style={{ width: '100%', maxWidth: '100%' }}>
        <div className="bubble bubble--agent">
          <div className="result-card">
            {/* Chart */}
            <div className="result-section">
              <div className="chart-title-row">
                <span className="chart-label">Chart</span>
                {result.isDemo && <span className="demo-badge">Demo result</span>}
              </div>
              {result.params && (
                <p className="chart-params">
                  {result.params.start_deg}° to {result.params.end_deg}° · {result.params.step_deg}° steps · {Math.round((result.params.end_deg - result.params.start_deg) / result.params.step_deg) + 1} points
                </p>
              )}
              <InlineChart trace={result.trace} stats={result.stats} svgRef={svgRef} />
              <p className="chart-stats">
                CL {result.stats.min.toFixed(3)} to {result.stats.max.toFixed(3)}
                {result.stats.atZero !== null && ` · CL at 0°: ${Math.abs(result.stats.atZero) < 1e-9 ? '0.000' : result.stats.atZero.toFixed(3)}`}
              </p>
            </div>

            {/* Report */}
            <div className="result-section">
              {result.explanationUnavailable ? (
                <p className="explanation-unavailable">Explanation unavailable — chart and script are preserved.</p>
              ) : (
                <div>
                  {sections.map(({ heading, body }) => (
                    <div key={heading} className="report-section-item">
                      <div className="section-heading">{heading}</div>
                      <p className="section-body">{body}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Script */}
            <details className="script-details">
              <summary>Executed script</summary>
              <pre className="script-code"><code>{result.script}</code></pre>
            </details>

            {/* PDF */}
            <a ref={downloadRef} style={{ display: 'none' }} aria-hidden="true" />
            <button className="pdf-btn" onClick={handlePDF} disabled={pdfState === 'generating'}>
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                <path d="M8 2v8M8 10l-3-3M8 10l3-3M3 13h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              {pdfState === 'generating' ? 'Generating…' : 'Download PDF report'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
