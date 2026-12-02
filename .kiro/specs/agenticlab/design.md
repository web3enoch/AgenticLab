# AgenticLab — Design

## Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│  Browser (AgenticLab)                                   │
│  ┌────────────┐   POST /api/select-tool  ┌────────────┐ │
│  │  React UI  │ ──────────────────────► │  Vercel    │ │
│  │  (mobile)  │ ◄────────────────────── │  Function  │ │
│  └─────┬──────┘    { tool_call }        │ (OpenRouter│ │
│        │                                └────────────┘ │
│        │   POST /api/explain                           │
│        │ ──────────────────────► ┌────────────┐        │
│        │ ◄────────────────────── │  Vercel    │        │
│        │    { report }           │  Function  │        │
│        │                         └────────────┘        │
│        │ new Worker('/worker-proxy.js')                 │
│        ▼                                                │
│  ┌────────────┐  { type:"run", runId, source }         │
│  │  MatLite   │ ────────────────────────────────────►  │
│  │ Web Worker │ ◄────────────────────────────────────  │
│  └────────────┘  { type:"complete", plots, … }         │
└─────────────────────────────────────────────────────────┘
```

## Agent Loop (two model calls)

1. **Tool-select call** (`POST /api/select-tool`):
   - System prompt + user message + `wind_tunnel_sweep` tool definition
   - Model returns `tool_calls` JSON with parameters
   - If no tool call returned, try fallback model once; otherwise return error

2. **Browser computes** (between the two model calls):
   - Validate parameters with `validateWindTunnelParams`
   - Generate MATLAB-style script with `generateWindTunnelScript`
   - Run script in MatLite Web Worker via `runInWorker`
   - Extract trace + summary stats from worker `complete` response

3. **Explain call** (`POST /api/explain`):
   - Tool result (trace, stats, script) + original prompt
   - Model returns plain-language lab report (4 sections)
   - If this call fails, preserve chart and mark explanation unavailable

## Worker Proxy

The MatLite Web Worker cannot be loaded cross-origin. Both dev and production
serve it same-origin:

- **Dev**: Vite proxy `/worker-proxy.js` → `https://matlite.vercel.app/assets/worker-CR_AHLfN.js`
- **Production**: Vercel rewrite `/worker-proxy.js` → `https://matlite.vercel.app/assets/worker-CR_AHLfN.js`

## File Layout

```
AgenticLab/
├── .kiro/specs/agenticlab/    ← this spec
├── api/
│   ├── select-tool.ts         ← Vercel serverless: tool-select model call
│   └── explain.ts             ← Vercel serverless: explain model call
├── src/
│   ├── App.tsx
│   ├── types.ts
│   ├── styles.css
│   ├── components/
│   │   ├── PromptBox.tsx
│   │   ├── RunStatus.tsx
│   │   ├── ChartPanel.tsx
│   │   └── ReportPanel.tsx
│   ├── hooks/
│   │   └── useExperiment.ts   ← orchestrates full 3-step flow
│   └── lib/
│       ├── worker-client.ts   ← MatLite Web Worker wrapper
│       ├── wind-tunnel.ts     ← param validator + script generator
│       ├── pdf-export.ts      ← jsPDF report builder
│       └── mock-agent.ts      ← dev mocks for both model calls
├── docs/
│   ├── worker-setup.md
│   └── devpost.md
├── demo/
│   ├── saved-result.json      ← saved acceptance-check result
│   └── saved-result.pdf
├── vercel.json                ← prod rewrite for /worker-proxy.js
├── vite.config.ts             ← dev proxy for /worker-proxy.js
├── .env.example
└── README.md
```

## Experiment Adapter Interface

The wind-tunnel experiment follows an implicit adapter pattern:
- Validator: `validateWindTunnelParams(params)`
- Script generator: `generateWindTunnelScript(params): string`
- Trace extractor: `extractTrace(plots): WindTunnelTrace`
- Stats: `summaryStats(trace): SummaryStats`

Future experiments (Cantera, CFD, circuit simulation) add their own adapter
modules without changing the core agent loop.

## Roadmap (out of scope for Kiroween 2026)

- Cantera combustion chemistry
- CFD simulations
- CAD geometry tools
- File upload experiments
- Multi-turn conversation
