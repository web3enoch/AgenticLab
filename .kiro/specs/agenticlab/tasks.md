# AgenticLab — Implementation Tasks

Kiroween 2026 deadline: Friday 4 December 2026, 23:00 WAT

## Tasks

- [x] **Task 1**: Kiro spec and project scaffold
  - Vite + React + TypeScript project at `~/AgenticLab/`
  - `.kiro/specs/agenticlab/` spec files (this file)
  - `.env.example`, `MIT LICENSE`, `README.md` placeholder
  - Git initialised, spec committed

- [x] **Task 2**: OpenRouter tool-calling smoke test
  - `api/select-tool.ts` — tool-select model call
  - `api/explain.ts` — explain model call
  - `vercel.json` with worker rewrite
  - `src/lib/mock-agent.ts` — dev mocks for both calls
  - `vite.config.ts` with dev proxy for `/worker-proxy.js`
  - Confirm one live OpenRouter request returns `tool_calls`

- [x] **Task 3**: MatLite Web Worker client
  - `src/lib/worker-client.ts` — typed wrapper with 30 s timeout
  - `docs/worker-setup.md`
  - Browser smoke test: trivial script runs in worker, `complete` message arrives

- [x] **Task 4**: Wind-tunnel experiment — validator and script generator
  - `src/lib/wind-tunnel.ts` — `validateWindTunnelParams`, `generateWindTunnelScript`, `extractTrace`, `summaryStats`
  - Unit tests in `src/lib/wind-tunnel.test.ts`
  - All tests pass with `npx tsx --test`

- [x] **Task 5**: End-to-end agent loop (mocked)
  - `src/types.ts`
  - `src/hooks/useExperiment.ts` — full 3-step orchestration
  - `.env` with `VITE_USE_MOCK_AGENT=true`
  - Full mock run: 7 points, CL=0 at α=0, mock report

- [x] **Task 6**: React UI — mobile-first layout
  - `src/App.tsx`, `src/styles.css`
  - `src/components/PromptBox.tsx`
  - `src/components/RunStatus.tsx` — all 5 recovery messages
  - `src/components/ChartPanel.tsx` — SVG chart, axis labels, Demo badge
  - `src/components/ReportPanel.tsx` — 4-section report, collapsible script
  - Layout verified at 360 px and 390 px

- [x] **Task 7**: PDF export
  - `src/lib/pdf-export.ts` — jsPDF with chart image + report
  - Download PDF button wired in `ReportPanel`
  - Manual test: PDF contains chart and report

- [x] **Task 8**: Live OpenRouter end-to-end check and acceptance tests
  - Both acceptance prompts verified against real API
  - 5 error paths verified with mocks
  - `demo/saved-result.json` and `demo/saved-result.pdf` saved
  - "Load demo" button added to UI

- [x] **Task 9**: Devpost handoff and repo preparation
  - Full `README.md`
  - `docs/worker-setup.md` (detailed)
  - `docs/devpost.md` (description, Kiro write-up, disclosure, video slot)
  - `npm run build` passes
  - Production deployment URL live and added to README
  - Public GitHub repo ready for Devpost submission
