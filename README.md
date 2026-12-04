# AgenticLab

A virtual lab for science and engineering. Describe an experiment in plain language;
an AI agent writes a MatLite script, runs it in the browser, and returns a labelled chart
and a downloadable PDF lab report. No engineering software to install — works from
any phone.

Built with Kiro for [Kiroween 2026](https://kiroween.devpost.com) by Enoch (Lagos State University).

**Live demo:** https://agenticlab-chi.vercel.app

[Watch the Kiroween demo on YouTube](https://youtu.be/YoACfD7yLhU?si=25gsI7TxnNnmq3Yf)

## Demo

> "Use the virtual wind tunnel to plot lift coefficient from −6° to 6° in 2° steps.
> Explain what happens at 0°."

The model writes a script for those inputs. MatLite runs it in the browser and
computes the points for a chart, a four-section lab report, and a PDF download.
To try a different experiment, ask for the displacement of an object starting
from rest at a constant acceleration of 2 m/s² from 0 to 5 seconds in 1-second steps.

## Quick start

```bash
git clone https://github.com/web3enoch/AgenticLab.git
cd AgenticLab
cp .env.example .env.local
# Set OPENROUTER_API_KEY in .env.local and choose a model that supports tool calls
npm install
vercel dev        # starts Vite dev server + serverless functions
# Open http://localhost:3000
```

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `OPENROUTER_API_KEY` | Yes | Free key from [openrouter.ai/keys](https://openrouter.ai/keys) |
| `OPENROUTER_MODEL` | Yes | An OpenRouter model with tool calling, such as `openrouter/free` |

API keys stay on the server. Server logs include the full OpenRouter request body
and raw response, with the authorization header redacted. The script source and
request ID are also logged when the script is sent to MatLite.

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
    │  model-generated MatLite script
    ▼
MatLite Web Worker      ← browser, same-origin via /worker-proxy.js
    │  complete: { plots, diagnostics }
    ▼
POST /api/explain       ← Vercel serverless (OpenRouter call 2)
    │  report text
    ▼
Chart + Lab Report + PDF download
```

A successful run makes two model calls. The first sends the current prompt and
returns the script for the MatLite worker. The second sends the same prompt, script,
and computed results to write the lab report. Script generation errors appear
in the chat and stop the run.

## Worker setup

See [docs/worker-setup.md](docs/worker-setup.md) for how the MatLite compute
engine is loaded, what to do if the public worker URL changes, and how to
reproduce the integration with no dependency on the private MatLite repo.

## Running tests

```bash
npm test
npm run typecheck
npm run build
```

## Disclosure

MatLite is a pre-existing compute engine. AgenticLab's interface, agent loop,
MatLite adapter, and report flow were built during Kiroween 2026.

See [docs/devpost.md](docs/devpost.md) for the full Devpost submission materials.

## Licence

MIT — see [LICENSE](LICENSE).
