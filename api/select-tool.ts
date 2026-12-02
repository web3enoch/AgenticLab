import { randomUUID } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { callModel, ModelError, sendModelError } from '../server/openrouter.js';

const PATH = '/api/select-tool';
const SYSTEM_PROMPT = [
  'You are AgenticLab, a virtual science and engineering lab.',
  'Generate a self-contained MATLAB-style MatLite script for the experiment requested in the current user message. Use the variables, equations, values, ranges, and units in that request.',
  'The app displays one 2D line plot. Use plot(x, y) with real finite data and label it with xlabel, ylabel, and title. Use built-in operations and data defined in the script.',
  'Submit the executable source through run_matlite with no Markdown fences or surrounding prose. If you need essential information or the request cannot be run in this lab, explain that in a brief reply.',
].join(' ');

const RUN_MATLITE = {
  type: 'function',
  function: {
    name: 'run_matlite',
    description: 'Run a MatLite script for the experiment in the user request.',
    parameters: {
      type: 'object',
      properties: { script: { type: 'string', description: 'Executable MatLite source code.' } },
      required: ['script'],
      additionalProperties: false,
    },
  },
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  const prompt: unknown = req.body?.prompt;
  if (typeof prompt !== 'string' || !prompt.trim()) {
    return res.status(400).json({ error: 'invalid_input', message: 'Enter an experiment description.' });
  }

  const requestId = randomUUID();
  try {
    const { message, model } = await callModel(requestId, PATH, {
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: prompt },
      ],
      tools: [RUN_MATLITE],
      tool_choice: 'auto',
    });

    const calls = message.tool_calls;
    if (calls == null || (Array.isArray(calls) && calls.length === 0)) {
      const detail = typeof message.refusal === 'string' ? message.refusal : message.content;
      throw new ModelError(
        422, 'script_unavailable',
        typeof detail === 'string' && detail.trim() ? detail.trim() : 'The model did not return a MatLite script.',
      );
    }
    const call = Array.isArray(calls) && calls.length === 1 ? calls[0] : null;
    if (call?.type !== 'function' || call.function?.name !== RUN_MATLITE.function.name || typeof call.function.arguments !== 'string') {
      throw new ModelError(502, 'invalid_model_response', 'The model returned an invalid MatLite tool call.');
    }

    let script: unknown;
    try {
      script = JSON.parse(call.function.arguments)?.script;
    } catch {
      throw new ModelError(502, 'invalid_model_response', 'The model returned invalid MatLite tool arguments.');
    }
    if (typeof script !== 'string' || !script.trim() || /^[ \t]*```/m.test(script)) {
      throw new ModelError(502, 'invalid_model_response', 'The model returned an empty or incorrectly formatted MatLite script.');
    }

    const source = 'openrouter:run_matlite';
    console.info('[AgenticLab] Script produced', { requestId, path: PATH, model, source });
    return res.status(200).json({ script, requestId, model, source });
  } catch (error) {
    return sendModelError(res, PATH, requestId, error);
  }
}
