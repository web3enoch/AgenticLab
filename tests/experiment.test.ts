import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import selectTool from '../api/select-tool.js';
import explain from '../api/explain.js';
import { extractTrace, summaryStats } from '../src/lib/plot.js';

function configureModel(t: TestContext, key = 'test-secret') {
  const env = { OPENROUTER_API_KEY: key, OPENROUTER_MODEL: 'test/model' };
  for (const [name, value] of Object.entries(env)) {
    const original = process.env[name];
    process.env[name] = value;
    t.after(() => {
      if (original === undefined) delete process.env[name];
      else process.env[name] = original;
    });
  }
}

async function request(handler: typeof selectTool, body: object) {
  const headers = new Headers();
  let status = 200;
  let data: Record<string, unknown> = {};
  const res = {
    setHeader: (name: string, value: string) => headers.set(name, value),
    status: (code: number) => {
      status = code;
      return res;
    },
    json: (value: Record<string, unknown>) => {
      data = value;
    },
  };
  await handler({ method: 'POST', body } as VercelRequest, res as unknown as VercelResponse);
  return { headers, status, data };
}

function toolCall(args: string, name = 'run_matlite') {
  return {
    model: 'test/model',
    choices: [{
      finish_reason: 'tool_calls',
      message: { tool_calls: [{ type: 'function', function: { name, arguments: args } }] },
    }],
  };
}

test('each prompt goes to the model and returns its exact script with provenance', async t => {
  configureModel(t);
  const info = t.mock.method(console, 'info', () => {});
  const prompts = ['Plot displacement from 0 to 3 seconds.', 'Plot a sine wave over one period.'];
  const scripts = ['\n t = 0:3; plot(t, t.^2);\n', 'x = 0:0.1:2*pi; plot(x, sin(x));\n'];
  const raws = scripts.map(script => JSON.stringify(toolCall(JSON.stringify({ script }))));
  let requestIndex = 0;

  const fetchModel = t.mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
    assert.equal(url, 'https://openrouter.ai/api/v1/chat/completions');
    assert.equal(options.cache, 'no-store');
    const payload = JSON.parse(options.body as string);
    assert.deepEqual(payload.messages[1], { role: 'user', content: prompts[requestIndex] });
    assert.doesNotMatch(payload.messages[0].content, /wind tunnel|lift coefficient/i);
    assert.equal(payload.model, 'test/model');
    assert.equal(payload.tools[0].function.name, 'run_matlite');
    assert.equal('tool_choice' in payload, false);
    assert.equal(payload.provider.allow_fallbacks, false);
    return new Response(raws[requestIndex++]);
  });

  const ids = new Set();
  for (let i = 0; i < prompts.length; i++) {
    const result = await request(selectTool, { prompt: prompts[i] });
    assert.equal(result.status, 200);
    assert.equal(result.headers.get('cache-control'), 'no-store');
    assert.equal(result.data.script, scripts[i]);
    assert.equal(result.data.source, 'openrouter:run_matlite');
    assert.equal(typeof result.data.requestId, 'string');
    ids.add(result.data.requestId);
  }
  assert.equal(fetchModel.mock.callCount(), 2);
  assert.equal(ids.size, 2);

  const logs = info.mock.calls.map(call => call.arguments as unknown[]);
  const requestLogs = logs.filter(([event]) => event === '[AgenticLab] OpenRouter request');
  requestLogs.forEach(([, record], i) => {
    assert.doesNotMatch(record as string, /test-secret/);
    assert.equal(JSON.parse(record as string).body, fetchModel.mock.calls[i].arguments[1].body);
  });
  const responseLogs = logs.filter(([event]) => event === '[AgenticLab] OpenRouter raw response');
  assert.deepEqual(responseLogs.map(([, record]) => JSON.parse(record as string).body), raws);
});

test('failed model responses return errors without a script or another attempt', async t => {
  configureModel(t);
  t.mock.method(console, 'info', () => {});
  t.mock.method(console, 'warn', () => {});
  t.mock.method(console, 'error', () => {});

  const cases = [
    { response: () => new Response('rate limited', { status: 429 }), status: 429, error: 'quota_exhausted' },
    { response: () => new Response('service unavailable', { status: 503 }), status: 502, error: 'upstream_error' },
    { response: () => { throw new Error('network error'); }, status: 502, error: 'upstream_error' },
    { response: () => new Response('not JSON'), status: 502, error: 'invalid_model_response' },
    { response: () => Response.json(toolCall('{')), status: 502, error: 'invalid_model_response' },
    { response: () => Response.json(toolCall('{"script":"  "}')), status: 502, error: 'invalid_model_response' },
    { response: () => Response.json(toolCall('{"script":42}')), status: 502, error: 'invalid_model_response' },
    { response: () => Response.json(toolCall('{"script":"plot(1, 2);"}', 'wrong_tool')), status: 502, error: 'invalid_model_response' },
    {
      response: () => Response.json({ choices: [{ message: { content: 'What sample interval should I use?' } }] }),
      status: 422,
      error: 'script_unavailable',
    },
  ];

  let nextResponse: () => Response;
  const fetchModel = t.mock.method(globalThis, 'fetch', async () => nextResponse());
  for (const [index, { response, status, error }] of cases.entries()) {
    nextResponse = response;
    const result = await request(selectTool, { prompt: 'Run an experiment.' });
    assert.equal(result.status, status);
    assert.equal(result.data.error, error);
    assert.equal(typeof result.data.message, 'string');
    assert.equal('script' in result.data, false);
    assert.equal(fetchModel.mock.callCount(), index + 1);
  }
});

test('missing configuration stops before any model call', async t => {
  configureModel(t, '');
  t.mock.method(console, 'warn', () => {});
  const fetchModel = t.mock.method(globalThis, 'fetch', async () => new Response());
  const result = await request(selectTool, { prompt: 'Plot a sine wave.' });
  assert.equal(result.status, 500);
  assert.equal(result.data.error, 'missing_config');
  assert.equal(fetchModel.mock.callCount(), 0);
});

test('report requests include the same prompt and computed data, and reject empty output', async t => {
  configureModel(t);
  t.mock.method(console, 'info', () => {});
  t.mock.method(console, 'warn', () => {});

  const prompt = 'Plot displacement from rest.';
  const toolResult = { trace: { x: [0, 1, 2], y: [0, 1, 4] }, script: 't = 0:2; plot(t, t.^2);' };
  let content = '**Result:** Displacement increased from 0 to 4.';
  t.mock.method(globalThis, 'fetch', async (_url: string, options: RequestInit) => {
    const { messages } = JSON.parse(options.body as string);
    assert.equal(messages[1].content, prompt);
    assert.ok(messages[2].content.includes(JSON.stringify(toolResult)));
    return Response.json({ choices: [{ message: { content } }] });
  });

  const result = await request(explain, { prompt, toolResult });
  assert.equal(result.status, 200);
  assert.equal(result.data.report, content);
  content = ' ';
  const empty = await request(explain, { prompt, toolResult });
  assert.equal(empty.status, 502);
  assert.equal(empty.data.error, 'invalid_model_response');
});

test('chart data and labels come from the MatLite result', () => {
  const x = [0, 1, 2, 3];
  const y = [0, 1, 4, 9];
  const trace = extractTrace([{
    series: [{ x, y }],
    title: 'Displacement from rest',
    xLabel: 'Time (s)',
    yLabel: 'Displacement (m)',
  }]);
  assert.deepEqual(trace, { x, y, title: 'Displacement from rest', xLabel: 'Time (s)', yLabel: 'Displacement (m)' });
  assert.deepEqual(summaryStats(trace), { min: 0, max: 9, atZero: 0 });

  assert.throws(() => extractTrace([]), /did not produce a line plot/);
  assert.throws(() => extractTrace([{ series: [{ x: [1], y: [Infinity] }] }]), /finite x and y/);
  assert.throws(() => extractTrace([{ series: [{ x: [1, 2], y: [3] }] }]), /finite x and y/);
});
