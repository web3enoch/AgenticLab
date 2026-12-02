import { useRef, useState } from 'react';
import type { ExperimentState } from '../types';
import { formatValue } from '../lib/plot';
import InlineChart from './InlineChart';

// ── Progress timeline ──────────────────────────────────────────────────────
const STEPS = [
  { step: 'selecting', label: 'Generating script' },
  { step: 'computing', label: 'Running in MatLite' },
  { step: 'explaining', label: 'Writing report' },
];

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
export default function AgentMessage(state: ExperimentState) {
  const { step } = state;
  const result = step === 'done' ? state.result : null;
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
  if (step === 'error') {
    const { error } = state;
    return (
      <div className="message message--agent">
        <div className="error-bubble" role="alert">
          <div className="error-title">
            {error.code === 'missing_config'        && 'Configuration error'}
            {error.code === 'quota_exhausted'        && 'Quota reached'}
            {error.code === 'invalid_input'          && 'Invalid input'}
            {error.code === 'compute_failure'        && 'Computation failed'}
            {error.code === 'script_unavailable'    && 'Script unavailable'}
            {error.code === 'upstream_error'         && 'Service error'}
          </div>
          <div className="error-body">{error.message}</div>
          {error.script && (
            <details className="script-details">
              <summary>MatLite source</summary>
              <pre className="script-code"><code>{error.script}</code></pre>
            </details>
          )}
        </div>
      </div>
    );
  }

  // ── Running: show progress timeline ───────────────────────────────────
  if (step === 'selecting' || step === 'computing' || step === 'explaining') {
    const activeIdx = STEPS.findIndex(stage => stage.step === step);
    return (
      <div className="message message--agent" style={{ width: '100%', maxWidth: '100%' }}>
        <div className="bubble bubble--agent">
          <div className="progress-timeline">
            {STEPS.map(({ step, label }, i) => {
              const status = i < activeIdx ? 'done' : i === activeIdx ? 'active' : 'wait';
              return <TimelineStep key={step} label={label} status={status} />;
            })}
          </div>
        </div>
      </div>
    );
  }

  // ── Done: show result ──────────────────────────────────────────────────
  if (result) {
    const sections = parseReport(result.report);
    return (
      <div className="message message--agent" style={{ width: '100%', maxWidth: '100%' }}>
        <div className="bubble bubble--agent">
          <div className="result-card">
            {/* Chart */}
            <div className="result-section">
              <div className="chart-title-row">
                <span className="chart-label">{result.trace.title || 'Chart'}</span>
              </div>
              <InlineChart trace={result.trace} stats={result.stats} svgRef={svgRef} />
              <p className="chart-stats">
                {result.trace.x.length} points · Y range {formatValue(result.stats.min)} to {formatValue(result.stats.max)}
              </p>
            </div>

            {/* Report */}
            <div className="result-section">
              {result.explanationError ? (
                <p className="explanation-unavailable" role="alert">Report unavailable. {result.explanationError}</p>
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
