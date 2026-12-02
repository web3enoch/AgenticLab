import { randomUUID } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { callModel, ModelError, sendModelError } from '../server/openrouter.js';

const PATH = '/api/explain';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  const { prompt, toolResult } = req.body ?? {};
  if (typeof prompt !== 'string' || !prompt.trim() || !toolResult || typeof toolResult !== 'object') {
    return res.status(400).json({ error: 'invalid_input', message: 'The report needs the experiment description and computed result.' });
  }

  const requestId = randomUUID();
  try {
    const { message } = await callModel(requestId, PATH, {
      messages: [
        {
          role: 'system',
          content: 'You are AgenticLab. Write a short lab report with exactly four paragraphs labelled **Objective:**, **Method:**, **Result:**, and **Limitation:**. Base your claims on the supplied MatLite results. Be plain and educational. Keep each paragraph to 2–3 sentences.',
        },
        { role: 'user', content: prompt },
        { role: 'user', content: 'MatLite results for the experiment:\n' + JSON.stringify(toolResult) },
      ],
    });
    const report = message.content;
    if (typeof report !== 'string' || !report.trim()) {
      throw new ModelError(502, 'invalid_model_response', 'The model did not return a lab report.');
    }
    return res.status(200).json({ report });
  } catch (error) {
    return sendModelError(res, PATH, requestId, error);
  }
}
