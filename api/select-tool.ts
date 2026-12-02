import type { VercelRequest, VercelResponse } from '@vercel/node';

const KEY = process.env.OPENROUTER_API_KEY ?? '';

// Model priority list — tried in order until one returns a tool call.
// openrouter/free auto-selects a free model that supports tool calling.
// The others are known-good free fallbacks with verified tool-call support.
const MODELS: string[] = [
  process.env.OPENROUTER_MODEL || 'openrouter/free',
  'google/gemini-2.0-flash-exp:free',
  'qwen/qwen3-235b-a22b:free',
  'meta-llama/llama-3.3-70b-instruct:free',
  process.env.OPENROUTER_FALLBACK_MODEL || '',
].filter(Boolean).filter((m, i, a) => a.indexOf(m) === i); // deduplicate

const WIND_TUNNEL_TOOL = {
  type: 'function',
  function: {
    name: 'wind_tunnel_sweep',
    description:
      'Run a low-speed wind-tunnel lift-coefficient sweep over a range of angles of attack using the thin-airfoil approximation. Valid for symmetric airfoil below stall (~12°).',
    parameters: {
      type: 'object',
      properties: {
        start_deg: {
          type: 'number',
          description: 'Start angle of attack in degrees (min −8)',
        },
        end_deg: {
          type: 'number',
          description: 'End angle of attack in degrees (max 8)',
        },
        step_deg: {
          type: 'number',
          description: 'Step size in degrees (positive, results in at most 41 samples)',
        },
      },
      required: ['start_deg', 'end_deg', 'step_deg'],
    },
  },
};

async function callModel(model: string, messages: object[]) {
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${KEY}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://agenticlab.vercel.app',
      'X-Title': 'AgenticLab',
    },
    body: JSON.stringify({
      model,
      messages,
      tools: [WIND_TUNNEL_TOOL],
      tool_choice: 'required',  // force a tool call — no prose fallback
    }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw { status: res.status, body: text };
  }
  return res.json();
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'method_not_allowed' });
  }
  if (!KEY) {
    return res.status(500).json({
      error: 'missing_config',
      message: 'OPENROUTER_API_KEY is not set',
    });
  }

  const { prompt } = req.body as { prompt?: string };
  if (!prompt) {
    return res.status(400).json({ error: 'missing_prompt' });
  }

  const messages = [
    {
      role: 'system',
      content:
        'You are AgenticLab, a virtual science lab assistant. When the student asks to run a wind-tunnel experiment, call the wind_tunnel_sweep tool with appropriate parameters extracted from the request. If the request is for a different experiment, do not call the tool and instead explain that the demo currently supports a wind-tunnel lift-coefficient sweep only. Do not answer outside the scope of science experiments.',
    },
    { role: 'user', content: prompt },
  ];

  let lastError = 'No models available';

  for (const model of MODELS) {
    let data: any;
    try {
      data = await callModel(model, messages);
    } catch (err: any) {
      if (err.status === 429) {
        return res.status(429).json({
          error: 'quota_exhausted',
          message: 'Rate limit reached. Try again later.',
        });
      }
      // This model errored — log and try next
      lastError = `${model}: ${String(err.body ?? err)}`;
      continue;
    }

    const toolCall = data?.choices?.[0]?.message?.tool_calls?.[0];
    if (toolCall) {
      return res.status(200).json({ tool_call: toolCall, model_used: model });
    }

    // Model responded but no tool call — try next
    lastError = `${model}: responded without tool call`;
  }

  return res.status(502).json({
    error: 'tool_call_missing',
    message: `All models responded without a tool call. Last error: ${lastError}`,
  });
}
