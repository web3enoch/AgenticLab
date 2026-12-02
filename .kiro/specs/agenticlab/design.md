# AgenticLab — Design

## Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│  Browser (AgenticLab)                                   │
│  ┌────────────┐   POST /api/select-tool  ┌────────────┐ │
│  │  React UI  │ ──────────────────────► │  Vercel    │ │
│  │  (mobile)  │ ◄────────────────────── │  Function  │ │
│  └─────┬──────┘    { script }           │ (OpenRouter│ │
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

1. **Script generation** (`POST /api/select-tool`):
   - Send the current user message with experiment-neutral instructions and the `run_matlite` tool definition.
   - Return the script from the configured model's tool call. A failed or malformed response stops the run and shows an error.

2. **Browser computes** (between the two model calls):
   - Pass the returned source unchanged to the MatLite Web Worker via `runInWorker`.
   - Extract a labelled 2D line trace and summary stats from the worker `complete` response.
   - Keep each script, chart, report, or error with its originating prompt.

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
│   ├── select-tool.ts         ← Vercel serverless: script generation
│   └── explain.ts             ← Vercel serverless: explain model call
├── server/
│   └── openrouter.ts          ← model requests and response logging
├── src/
│   ├── App.tsx
│   ├── types.ts
│   ├── styles.css
│   ├── components/
│   │   ├── AgentMessage.tsx   ← progress, errors, script, and report
│   │   └── InlineChart.tsx
│   ├── hooks/
│   │   └── useExperiment.ts   ← live runs and chat history
│   └── lib/
│       ├── worker-client.ts   ← MatLite Web Worker wrapper
│       ├── plot.ts            ← chart trace and summary statistics
│       └── pdf-export.ts      ← jsPDF report builder
├── docs/
│   ├── worker-setup.md
│   └── devpost.md
├── demo/
│   └── saved-result.json      ← saved acceptance-check result
├── vercel.json                ← prod rewrite for /worker-proxy.js
├── vite.config.ts             ← dev proxy for /worker-proxy.js
├── .env.example
└── README.md
```

## MatLite Results

The script generation tool asks for a single 2D line plot. The browser reads
the worker's x and y values and axis labels for the chart and the PDF. A
missing or invalid plot produces a compute error.

## Roadmap (out of scope for Kiroween 2026)

- Cantera combustion chemistry
- CFD simulations
- CAD geometry tools
- File upload experiments
- Multi-turn conversation
