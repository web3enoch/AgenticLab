import type { VercelRequest, VercelResponse } from '@vercel/node';

const MODEL = process.env.OPENROUTER_MODEL ?? '';
const FALLBACK = process.env.OPENROUTER_FALLBACK_MODEL ?? '';
const KEY = process.env.OPENROUTER_API_KEY ?? '';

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
      tool_choice: 'auto',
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

  let data: any;
  try {
    data = await callModel(MODEL, messages);
  } catch (err: any) {
    if (err.status === 429) {
      return res.status(429).json({
        error: 'quota_exhausted',
        message: 'Rate limit reached. Try again later.',
      });
    }
    return res.status(502).json({
      error: 'upstream_error',
      message: String(err.body ?? err),
    });
  }

  const choice = data?.choices?.[0];
  const toolCall = choice?.message?.tool_calls?.[0];

  if (!toolCall) {
    // Try fallback model once
    if (!FALLBACK) {
      return res.status(502).json({
        error: 'tool_call_missing',
        message:
          'Model did not return a tool call and no fallback is configured.',
      });
    }
    try {
      data = await callModel(FALLBACK, messages);
    } catch (err: any) {
      if (err.status === 429) {
        return res.status(429).json({
          error: 'quota_exhausted',
          message: 'Rate limit reached. Try again later.',
        });
      }
      return res.status(502).json({
        error: 'upstream_error',
        message: String(err.body ?? err),
      });
    }
    const fallbackCall = data?.choices?.[0]?.message?.tool_calls?.[0];
    if (!fallbackCall) {
      return res.status(502).json({
        error: 'tool_call_missing',
        message: 'Neither model returned a tool call.',
      });
    }
    return res.status(200).json({ tool_call: fallbackCall });
  }

  return res.status(200).json({ tool_call: toolCall });
}
