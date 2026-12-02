interface Props {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  disabled: boolean;
}

export default function PromptBox({ value, onChange, onSubmit, disabled }: Props) {
  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !disabled) {
      onSubmit();
    }
  };

  return (
    <div className="prompt-box">
      <label htmlFor="experiment-prompt" className="prompt-label">
        Describe your experiment
      </label>
      <textarea
        id="experiment-prompt"
        className="prompt-textarea"
        rows={3}
        placeholder="e.g. Plot lift coefficient from −6° to 6° in 2° steps. Explain what happens at 0°."
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKey}
        disabled={disabled}
        aria-label="Experiment description"
      />
      <button
        className="btn btn-primary"
        onClick={onSubmit}
        disabled={disabled || value.trim().length === 0}
        aria-busy={disabled}
      >
        {disabled ? 'Running…' : 'Run experiment'}
      </button>
    </div>
  );
}
