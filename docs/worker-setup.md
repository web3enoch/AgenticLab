# MatLite Worker Setup

## What is the worker?

MatLite is a browser-based MATLAB-style compute engine. Its core execution
runs in a [Web Worker](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API)
so it cannot block the UI thread. AgenticLab loads this worker to run
scientific scripts supplied by the AI agent.

## Why a proxy?

Web Workers can only be loaded from the **same origin** as the page. The MatLite
worker lives at `https://matlite.vercel.app/assets/worker-CR_AHLfN.js`, which is
a different origin from AgenticLab. We solve this with a transparent proxy:

- **In development**: Vite's dev server proxies `/worker-proxy.js` to the MatLite URL.
- **In production**: Vercel rewrites `/worker-proxy.js` to the MatLite URL server-side,
  so the browser sees it as same-origin.

The browser always loads the worker from `/worker-proxy.js` — it never sees
the MatLite origin directly.

## Public worker URL

```
https://matlite.vercel.app/assets/worker-CR_AHLfN.js
```

The filename `worker-CR_AHLfN.js` contains a content-hash (`CR_AHLfN`) generated
at build time. **If MatLite is rebuilt and redeployed, this hash will change.**

### What to do if you get a 404

1. Check the latest MatLite deployment at `https://matlite.vercel.app`.
2. View source or open DevTools → Network to find the new worker filename.
   It will be `worker-XXXXXXXX.js` in `/assets/`.
3. Update the URL in two places:
   - `vite.config.ts` — the `rewrite` target
   - `vercel.json` — the `destination` rewrite
4. Commit and redeploy AgenticLab.

## Worker protocol

The worker accepts one message type and sends back several:

```typescript
// Sent TO the worker:
{ type: 'run', runId: number, source: string }

// Received FROM the worker (stream):
{ type: 'output', runId, text, newline? }   // console output lines
{ type: 'clear-console', runId }             // clear console

// Received FROM the worker (terminal):
{
  type: 'complete',
  runId,
  duration,     // ms
  figure,       // FigureSettings
  plots,        // PlotFigure[]
  error?,       // Diagnostic (fatal)
  diagnostics,  // Diagnostic[]
  stopped?      // true if execution was halted
}
```

A `complete` message is valid when `stopped !== true` and `error` is absent.
AgenticLab's `worker-client.ts` enforces this — it rejects the Promise on
stopped or errored runs.

## Reproducing the integration without the private MatLite repo

You do not need access to the MatLite source repo. The public worker URL
is self-contained. Steps:

1. Clone AgenticLab
2. `npm install`
3. Set the server environment variables as described in the project README.
4. Run `vercel dev` to serve the model endpoints and the app. The worker loads from `https://matlite.vercel.app/assets/worker-CR_AHLfN.js`
   through the proxy at `/worker-proxy.js`

No MatLite source files are required at any point. The worker is a compiled,
self-contained JavaScript bundle.

## 30-second timeout

`worker-client.ts` sets a 30 s timeout. If the worker does not send a `complete`
message within that time, the worker is terminated and the Promise rejects with
`"Worker timeout after 30s"`. The UI shows a compute-failure recovery message
and displays the executed script so the student can investigate manually.
