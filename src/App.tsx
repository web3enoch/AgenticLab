import { useState, useRef } from 'react';
import { useExperiment } from './hooks/useExperiment';
import PromptBox from './components/PromptBox';
import RunStatus from './components/RunStatus';
import ChartPanel from './components/ChartPanel';
import ReportPanel from './components/ReportPanel';
import './styles.css';

export default function App() {
  const { step, result, error, run, loadDemo } = useExperiment();
  const [prompt, setPrompt] = useState('');
  const chartSvgRef = useRef<SVGSVGElement>(null);

  const isRunning =
    step === 'selecting' || step === 'computing' || step === 'explaining';

  return (
    <div className="app">
      <header className="app-header">
        <h1>AgenticLab</h1>
        <p className="tagline">Virtual lab for science and engineering</p>
      </header>

      <main>
        <PromptBox
          value={prompt}
          onChange={setPrompt}
          onSubmit={() => run(prompt)}
          disabled={isRunning}
        />

        <RunStatus step={step} error={error} />

        {!result && step === 'idle' && (
          <div className="demo-hint">
            <button className="btn btn-secondary" onClick={loadDemo}>
              Load demo result
            </button>
            <p className="hint-text">
              Try: "Use the virtual wind tunnel to plot lift coefficient from −6° to 6° in 2° steps."
            </p>
          </div>
        )}

        {result && (
          <>
            <ChartPanel
              trace={result.trace}
              stats={result.stats}
              isDemo={result.isDemo}
              params={result.params}
              svgRef={chartSvgRef}
            />
            <ReportPanel
              report={result.report}
              script={result.script}
              stats={result.stats}
              trace={result.trace}
              explanationUnavailable={result.explanationUnavailable}
              chartSvgRef={chartSvgRef}
            />
          </>
        )}
      </main>

      <footer className="app-footer">
        <p>Built for Kiroween 2026 · Enoch · Lagos State University</p>
      </footer>
    </div>
  );
}
