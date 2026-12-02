import type { VercelRequest, VercelResponse } from '@vercel/node';

const MODEL = process.env.OPENROUTER_MODEL ?? '';
const KEY = process.env.OPENROUTER_API_KEY ?? '';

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

  const { prompt, toolResult } = req.body as {
    prompt?: string;
    toolResult?: object;
  };
  if (!prompt || !toolResult) {
    return res.status(400).json({ error: 'missing_fields' });
  }

  const messages = [
    {
      role: 'system',
      content:
        'You are AgenticLab. Write a short lab report with exactly four paragraphs labelled **Objective:**, **Method:**, **Result:**, and **Limitation:**. Base every claim on the numbers returned by the tool. Be plain and educational. Address a university student. Keep each paragraph to 2–3 sentences.',
    },
    { role: 'user', content: prompt },
    {
      role: 'assistant',
      content: null,
      tool_calls: [
        {
          id: 'call_result',
          type: 'function',
          function: {
            name: 'wind_tunnel_sweep',
            arguments: JSON.stringify((toolResult as any).params),
          },
        },
      ],
    },
    {
      role: 'tool',
      tool_call_id: 'call_result',
      content: JSON.stringify(toolResult),
    },
    { role: 'user', content: 'Write the lab report now.' },
  ];

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${KEY}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://agenticlab.vercel.app',
      'X-Title': 'AgenticLab',
    },
    body: JSON.stringify({ model: MODEL, messages }),
  });

  if (!response.ok) {
    const text = await response.text();
    if (response.status === 429) {
      return res.status(429).json({
        error: 'quota_exhausted',
        message: 'Rate limit reached.',
      });
    }
    return res.status(502).json({ error: 'upstream_error', message: text });
  }

  const data = await response.json();
  const report = data?.choices?.[0]?.message?.content ?? '';
  return res.status(200).json({ report });
}
