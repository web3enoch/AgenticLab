# AgenticLab — Requirements

## Overview

AgenticLab is a virtual lab for science and engineering. A student describes an
experiment in plain language. An AI agent writes a MatLite script, runs the experiment,
and returns a chart and a short lab report. Usable from a low-cost phone with no
engineering software to install. First audience: students in Nigeria with limited
access to campus labs.

## Requirements

| ID  | Requirement |
|-----|-------------|
| R1  | New project folder `AgenticLab/` alongside `matlite/` |
| R2  | One Kiro spec under `.kiro/specs/agenticlab/` (requirements, design, tasks) |
| R3  | AI via OpenRouter, free model with tool calling, key in server-side env only — never in frontend bundle, repo, logs, or screenshots |
| R4  | Two model calls per successful run: generate script → browser computes → explain results |
| R5  | Use the configured model for each call, with no stored script or automatic retry; show model errors in the chat |
| R6  | MatLite runs in a browser Web Worker via `{ type:"run", runId, source }`; validate `complete` response; 30 s timeout kills worker; reject partial/stopped runs |
| R7  | Worker served same-origin via dev proxy + Vercel prod rewrite pointing to `https://matlite.vercel.app/assets/worker-CR_AHLfN.js` |
| R8  | Use `run_matlite(script)` to return source for the current prompt; display a 2D line plot from the worker result |
| R9  | Keep the thin-airfoil wind tunnel as the first demo; explain the model's limitations in the report |
| R10 | Show exact executed MATLAB-style script in result for student reproducibility |
| R11 | Vite + React UI; show prompt, run status, chart with units, four-section report (objective/method/result/limitation) |
| R12 | PDF download with chart and report via jsPDF |
| R13 | Show configuration, quota, invalid input, script generation, compute, and report errors; preserve the computed chart if the report fails |
| R14 | Layout verified at 360–390 px viewport |
| R15 | API keys never in frontend bundle, repo, logs, or screenshots |
| R16 | MIT licence, `README.md`, `.env.example`, setup guide, `.kiro/` tracked, public GitHub, Devpost materials |

## Acceptance Checks

1. Prompt: "Use the virtual wind tunnel to plot lift coefficient from −6° to 6° in 2° steps. Explain what happens at 0°."
   - Model emits a `run_matlite` call containing a script for those inputs
   - MatLite computes 7 data points
   - Chart crosses zero at α=0°
   - PDF download includes the same chart

2. Second prompt with different bounds and step (e.g. −4° to 4° in 1° steps):
   - Script and chart change with the new parameters (9 points), and the first result stays attached to its prompt
   - A different 2D experiment uses its own script, chart labels, and units

3. A quota error (429) appears in the UI and MatLite does not start

4. Invalid model output appears as an error and MatLite does not start

5. API key never appears in frontend network requests, git log, or screenshots
