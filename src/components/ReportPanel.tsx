import { useRef, useState, type RefObject } from 'react';
import type { WindTunnelTrace, SummaryStats } from '../lib/wind-tunnel';

interface Props {
  report: string;
  script: string;
  stats: SummaryStats;
  trace: WindTunnelTrace;
  explanationUnavailable: boolean;
  chartSvgRef: RefObject<SVGSVGElement | null>;
}

interface ReportSection {
  heading: string;
  body: string;
}

function parseReport(text: string): ReportSection[] {
  const labels = ['Objective', 'Method', 'Result', 'Limitation'];
  const sections: ReportSection[] = [];

  for (let i = 0; i < labels.length; i++) {
    const label = labels[i];
    // Match **Label:** or **Label** with optional colon
    const pattern = new RegExp(`\\*{1,2}${label}:?\\*{0,2}:?`, 'i');
    const start = text.search(pattern);
    if (start === -1) continue;

    const nextLabel = labels[i + 1];
    let end = text.length;
    if (nextLabel) {
      const nextPattern = new RegExp(`\\*{1,2}${nextLabel}:?\\*{0,2}:?`, 'i');
      const nextStart = text.search(nextPattern);
      if (nextStart > start) end = nextStart;
    }

    const slice = text.slice(start, end);
    const body = slice.replace(pattern, '').trim();
    sections.push({ heading: label, body });
  }

  // Fallback: if parsing failed, return the whole text as a single section
  if (sections.length === 0 && text.trim()) {
    sections.push({ heading: 'Report', body: text.trim() });
  }

  return sections;
}

export default function ReportPanel({
  report,
  script,
  stats,
  trace,
  explanationUnavailable,
  chartSvgRef,
}: Props) {
  const [pdfState, setPdfState] = useState<'idle' | 'generating'>('idle');
  const downloadRef = useRef<HTMLAnchorElement>(null);

  const handleDownloadPDF = async () => {
    setPdfState('generating');
    try {
      const { buildPDF } = await import('../lib/pdf-export');
      const svgEl = chartSvgRef.current;
      if (!svgEl) {
        alert('Chart not ready. Please wait for the experiment to finish.');
        setPdfState('idle');
        return;
      }
      const blob = await buildPDF(trace, stats, script, report, svgEl);
      const url = URL.createObjectURL(blob);
      const a = downloadRef.current!;
      a.href = url;
      a.download = `agenticlab-wind-tunnel-${new Date().toISOString().slice(0, 10)}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (e) {
      console.error('PDF generation failed:', e);
      alert('PDF generation failed. See console for details.');
    } finally {
      setPdfState('idle');
    }
  };

  const sections = explanationUnavailable ? [] : parseReport(report);

  return (
    <div className="report-panel">
      <h2 className="report-title">Lab Report</h2>

      {explanationUnavailable ? (
        <p className="explanation-unavailable">
          Explanation unavailable — chart and script are preserved.
        </p>
      ) : (
        <div className="report-sections">
          {sections.map(({ heading, body }) => (
            <div key={heading} className="report-section">
              <h3 className="section-heading">{heading}</h3>
              <p className="section-body">{body}</p>
            </div>
          ))}
        </div>
      )}

      <details className="script-details">
        <summary>Executed script (copy to reproduce)</summary>
        <pre className="script-code">
          <code>{script}</code>
        </pre>
      </details>

      <div className="report-actions">
        {/* eslint-disable-next-line jsx-a11y/anchor-has-content */}
        <a ref={downloadRef} style={{ display: 'none' }} aria-hidden="true" />
        <button
          className="btn btn-secondary"
          onClick={handleDownloadPDF}
          disabled={pdfState === 'generating'}
        >
          {pdfState === 'generating' ? 'Generating PDF…' : 'Download PDF'}
        </button>
      </div>
    </div>
  );
}
