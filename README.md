# AgenticLab

A virtual lab for science and engineering. Describe an experiment in plain language;
an AI agent selects a compute tool, runs it in-browser, and returns a labelled chart
and a downloadable PDF lab report. No engineering software to install — works from
any phone.

Built for [Kiroween 2026](https://kiroween.devpost.com) by Enoch (Lagos State University).

**Live demo:** _[Vercel URL — add after deployment]_

## Demo

> "Use the virtual wind tunnel to plot lift coefficient from −6° to 6° in 2° steps.
> Explain what happens at 0°."

The agent calls the `wind_tunnel_sweep` tool, MatLite computes 7 data points using
the thin-airfoil approximation (CL = 2π·α), and the app returns a chart, a four-section
lab report, and a PDF download — all in the browser.

## Quick start

```bash
git clone https://github.com/web3enoch/AgenticLab.git
cd AgenticLab
cp .env.example .env.local
# Fill in OPENROUTER_API_KEY in .env.local
npm install
vercel dev        # starts Vite dev server + serverless functions
# Open http://localhost:3000
```

For local dev without an API key, set `VITE_USE_MOCK_AGENT=true` in `.env.local`.
The mock returns a pre-built wind-tunnel result instantly.

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `OPENROUTER_API_KEY` | Yes | Free key from [openrouter.ai/keys](https://openrouter.ai/keys) |
| `OPENROUTER_MODEL` | Yes | e.g. `google/gemini-flash-1.5` |
| `OPENROUTER_FALLBACK_MODEL` | No | Second model tried if first fails tool-call check |
| `VITE_USE_MOCK_AGENT` | Dev | Set `true` to skip real API calls |

API keys are **server-side only** — never sent to the browser.

## Deploy to Vercel

```bash
gh repo create AgenticLab --public --source . --push
vercel link
vercel env add OPENROUTER_API_KEY
vercel env add OPENROUTER_MODEL
vercel --prod
```

Then add the deployment URL to this README.

## Architecture

```
Student prompt
    │
    ▼
POST /api/select-tool   ← Vercel serverless (OpenRouter call 1)
    │  tool_call: { start_deg, end_deg, step_deg }
    ▼
MatLite Web Worker      ← browser, same-origin via /worker-proxy.js
    │  complete: { plots, diagnostics }
    ▼
POST /api/explain       ← Vercel serverless (OpenRouter call 2)
    │  report text
    ▼
Chart + Lab Report + PDF download
```

Two model calls per run. The compute step runs entirely in the browser —
no data leaves the page except the tool result sent to `/api/explain`.

## Worker setup

See [docs/worker-setup.md](docs/worker-setup.md) for how the MatLite compute
engine is loaded, what to do if the public worker URL changes, and how to
reproduce the integration with no dependency on the private MatLite repo.

## Running tests

```bash
npm test          # 18 unit tests for validation, script gen, trace extraction
npm run build     # Vite production build (no tsc required — esbuild transpiles)
```

TypeScript check (requires a system tsc or the matlite repo alongside):

```bash
# If matlite is at ../matlite:
../matlite/node_modules/.bin/tsc --noEmit
```

## Disclosure

MatLite is a pre-existing compute engine. AgenticLab's interface, agent loop,
MatLite adapter, and report flow were built during Kiroween 2026.

See [docs/devpost.md](docs/devpost.md) for the full Devpost submission materials.

## Licence

MIT — see [LICENSE](LICENSE).
