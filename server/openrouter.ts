import type { VercelResponse } from '@vercel/node';

const URL = 'https://openrouter.ai/api/v1/chat/completions';

interface Completion {
  model?: string;
  error?: unknown;
  choices?: Array<{
    finish_reason?: string;
    message?: {
      content?: unknown;
      refusal?: unknown;
      tool_calls?: unknown;
    };
  }>;
}

export class ModelError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function callModel(
  requestId: string,
  path: string,
  payload: { messages: { role: string; content: string }[]; tools?: object[]; tool_choice?: string },
) {
  const key = process.env.OPENROUTER_API_KEY?.trim();
  const model = process.env.OPENROUTER_MODEL?.trim();
  if (!key || !model) {
    throw new ModelError(500, 'missing_config', 'Set OPENROUTER_API_KEY and OPENROUTER_MODEL on the server.');
  }

  const context = { requestId, path };
  const headers = {
    Authorization: 'Bearer ' + key,
    'Content-Type': 'application/json',
    'HTTP-Referer': 'https://agenticlab-chi.vercel.app',
    'X-Title': 'AgenticLab',
  };
  const body = JSON.stringify({
    model,
    ...payload,
    provider: { allow_fallbacks: false, require_parameters: true },
  });
  console.info('[AgenticLab] OpenRouter request', JSON.stringify({
    ...context,
    method: 'POST',
    url: URL,
    headers: { ...headers, Authorization: '[redacted]' },
    body,
  }));

  let response: Response;
  let raw: string;
  try {
    response = await fetch(URL, {
      method: 'POST', headers, body, cache: 'no-store', signal: AbortSignal.timeout(25_000),
    });
    raw = await response.text();
  } catch (error) {
    console.error('[AgenticLab] OpenRouter transport failed', context, error);
    throw new ModelError(502, 'upstream_error', 'Could not get a response from the model. Try again.');
  }
  console.info('[AgenticLab] OpenRouter raw response', JSON.stringify({ ...context, status: response.status, body: raw }));

  if (response.status === 429) {
    throw new ModelError(429, 'quota_exhausted', 'Model request limit reached. Try again later.');
  }
  if (!response.ok) {
    throw new ModelError(502, 'upstream_error', 'The model service returned HTTP ' + response.status + '.');
  }

  let data: Completion | null;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new ModelError(502, 'invalid_model_response', 'The model service returned invalid JSON.');
  }
  const choice = data?.choices?.[0];
  if (data?.error || !choice?.message || typeof choice.message !== 'object') {
    throw new ModelError(502, 'invalid_model_response', 'The model service returned an incomplete response.');
  }
  if (choice.finish_reason === 'length' || choice.finish_reason === 'content_filter' || choice.finish_reason === 'error') {
    throw new ModelError(502, 'invalid_model_response', 'The model could not complete its response.');
  }
  return { message: choice.message, model: typeof data?.model === 'string' ? data.model : model };
}

export function sendModelError(res: VercelResponse, path: string, requestId: string, error: unknown) {
  if (error instanceof ModelError) {
    console.warn('[AgenticLab] Model request failed', { requestId, path, error: error.code });
    return res.status(error.status).json({ error: error.code, message: error.message, requestId });
  }
  console.error('[AgenticLab] Unexpected model handler error', { requestId, path }, error);
  return res.status(500).json({ error: 'upstream_error', message: 'Could not process the model response.', requestId });
}
