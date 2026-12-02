# AgenticLab — Requirements

## Overview

AgenticLab is a virtual lab for science and engineering. A student describes an
experiment in plain language. An AI agent selects a compute tool, runs the experiment,
and returns a chart and a short lab report. Usable from a low-cost phone with no
engineering software to install. First audience: students in Nigeria with limited
access to campus labs.

## Requirements

| ID  | Requirement |
|-----|-------------|
| R1  | New project folder `AgenticLab/` alongside `matlite/` |
| R2  | One Kiro spec under `.kiro/specs/agenticlab/` (requirements, design, tasks) |
| R3  | AI via OpenRouter, free model with tool calling, key in server-side env only — never in frontend bundle, repo, logs, or screenshots |
| R4  | Two model calls per run: tool-select call → (browser computes) → explain call |
| R5  | Mock both model calls in dev (`VITE_USE_MOCK_AGENT=true`); no auto-retry; fallback to second free model only if first fails tool-call schema check |
| R6  | MatLite runs in a browser Web Worker via `{ type:"run", runId, source }`; validate `complete` response; 30 s timeout kills worker; reject partial/stopped runs |
| R7  | Worker served same-origin via dev proxy + Vercel prod rewrite pointing to `https://matlite.vercel.app/assets/worker-CR_AHLfN.js` |
| R8  | One tool — `wind_tunnel_sweep(start_deg, end_deg, step_deg)`: validate −8≤start<end≤8, step>0, samples≤41 |
| R9  | Thin-airfoil approximation CL=2π·α_rad; label as "simplified model — valid below stall" |
| R10 | Show exact executed MATLAB-style script in result for student reproducibility |
| R11 | Vite + React UI; show prompt, run status, chart with units, four-section report (objective/method/result/limitation) |
| R12 | PDF download with chart and report via jsPDF |
| R13 | Recovery messages for: missing config, quota exhausted, invalid input, compute failure, explain-step failure (preserve chart) |
| R14 | Layout verified at 360–390 px viewport |
| R15 | API keys never in frontend bundle, repo, logs, or screenshots |
| R16 | MIT licence, `README.md`, `.env.example`, setup guide, `.kiro/` tracked, public GitHub, Devpost materials |

## Acceptance Checks

1. Prompt: "Use the virtual wind tunnel to plot lift coefficient from −6° to 6° in 2° steps. Explain what happens at 0°."
   - Model emits `wind_tunnel_sweep` with `{start_deg: -6, end_deg: 6, step_deg: 2}`
   - MatLite computes 7 data points
   - Chart crosses zero at α=0°
   - PDF download includes the same chart

2. Second prompt with different bounds and step (e.g. −4° to 4° in 1° steps):
   - Script and chart change with the new parameters (9 points)

3. Mock quota error (429) → "Request limit reached. Try again later." shown in UI

4. Mock invalid input → specific validation error message shown in UI

5. API key never appears in frontend network requests, git log, or screenshots
