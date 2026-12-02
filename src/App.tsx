import { Fragment, useState, useRef, useEffect } from 'react';
import { useExperiment } from './hooks/useExperiment';
import AgentMessage from './components/AgentMessage';
import './styles.css';

export default function App() {
  const { runs, run } = useExperiment();
  const [draft, setDraft] = useState('');
  const conversationRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const step = runs.at(-1)?.step;
  const isRunning = step === 'selecting' || step === 'computing' || step === 'explaining';

  // Auto-scroll to bottom when turns or step change
  useEffect(() => {
    const el = conversationRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [runs]);

  const handleSend = () => {
    const text = draft.trim();
    if (!text || isRunning) return;
    setDraft('');
    run(text);
    // Reset textarea height
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setDraft(e.target.value);
    // Auto-grow
    e.target.style.height = 'auto';
    e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
  };

  return (
    <div className="app">
      {/* Header */}
      <header className="app-header">
        <img src="/logo.svg" alt="" className="header-logo" />
        <div className="header-text">
          <div className="header-name">AgenticLab</div>
          <div className="header-tagline">A virtual engineering lab on any device</div>
        </div>
        <div className="header-badges">
          <span className="badge">LLM agent</span>
          <span className="badge">MatLite compute</span>
          <span className="badge badge--kiro">Built with Kiro</span>
        </div>
      </header>

      {/* Conversation */}
      <div className="conversation" ref={conversationRef}>
        {runs.length === 0 ? (
          <div className="empty-state">
            <div className="welcome-bubble">
              <img src="/logo.svg" alt="" className="welcome-logo" />
              <div className="welcome-title">Hello, I'm AgenticLab</div>
              <p className="welcome-text">
                Describe an engineering experiment and I'll run it, generate a chart, and write a lab report — right here in your browser.
              </p>
            </div>
          </div>
        ) : (
          runs.map(({ prompt, ...state }, index) => (
            <Fragment key={index}>
              <div className="message message--user">
                <div className="bubble bubble--user">{prompt}</div>
              </div>
              <AgentMessage {...state} />
            </Fragment>
          ))
        )}
      </div>

      {/* Prompt bar */}
      <div className="prompt-bar">
        <div className="prompt-inner">
          <textarea
            ref={textareaRef}
            className="prompt-textarea"
            rows={1}
            placeholder="Describe an experiment…"
            value={draft}
            onChange={handleInput}
            onKeyDown={handleKeyDown}
            disabled={isRunning}
            aria-label="Experiment description"
          />
          <button
            className="send-btn"
            onClick={handleSend}
            disabled={isRunning || draft.trim().length === 0}
            aria-label="Send"
          >
            {/* Send arrow icon */}
            <svg viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M2 8L14 8M14 8L9 3M14 8L9 13" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
