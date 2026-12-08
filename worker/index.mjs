const API_PATH = '/api/copilot';
const MODEL = 'nvidia/nemotron-3.5-bolt-e4b';
const NVIDIA_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';
const MAX_BODY_BYTES = 8192;
const MAX_PROMPT_LENGTH = 1200;

function error(message, status) {
  return Response.json({ error: message }, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}

async function readPrompt(request) {
  if (!request.body || Number(request.headers.get('Content-Length')) > MAX_BODY_BYTES) return '';
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let length = 0;
  let json = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > MAX_BODY_BYTES) {
        await reader.cancel();
        return '';
      }
      json += decoder.decode(value, { stream: true });
    }
    const body = JSON.parse(json + decoder.decode());
    return typeof body?.prompt === 'string' ? body.prompt.trim() : '';
  } catch {
    return '';
  } finally {
    reader.releaseLock();
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== API_PATH) {
      return url.pathname.startsWith('/api/') ? error('Endpoint not found.', 404) : env.ASSETS.fetch(request);
    }
    if (request.method !== 'POST') return error('Use POST for Copilot requests.', 405);
    if (request.headers.get('Origin') !== url.origin) return error('Open Copilot on the AquaPulse site.', 403);
    if (!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json')) {
      return error('Send an application/json body.', 415);
    }
    if (!env.NVIDIA_API_KEY || !env.COPILOT_LIMIT || !env.COPILOT_PUBLIC_LIMIT) {
      return error('Hosted Copilot is currently unavailable.', 503);
    }

    const ip = request.headers.get('CF-Connecting-IP') || 'local';
    const { success } = await env.COPILOT_LIMIT.limit({ key: ip });
    if (!success) return error('Too many requests. Wait a minute and try again.', 429);
    const prompt = await readPrompt(request);
    if (!prompt || prompt.length > MAX_PROMPT_LENGTH || /(?:^|\D)\d{4}[\s-]?\d{4}[\s-]?\d{4}(?!\d)/.test(prompt)) {
      return error('Use 1–1,200 characters and remove personal ID numbers.', 400);
    }

    const publicQuota = await env.COPILOT_PUBLIC_LIMIT.limit({ key: 'showcase' });
    if (!publicQuota.success) return error('The Copilot demo is busy. Try again in a minute.', 429);

    try {
      const upstream = await fetch(NVIDIA_URL, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + env.NVIDIA_API_KEY,
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
        },
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(60000)]),
        body: JSON.stringify({
          model: MODEL,
          stream: true,
          max_tokens: 1024,
          temperature: 0.3,
          chat_template_kwargs: { enable_thinking: true },
          messages: [
            {
              role: 'system',
              content: 'You are AquaPulse’s general water information assistant. Answer briefly in the user’s language. You have no live water, locality, report, account, or emergency data and cannot take actions. Never fabricate those details or give a water-quality diagnosis. For a local incident or submitting a report, refer the user to the guided AquaPulse tools.',
            },
            { role: 'user', content: prompt },
          ],
        }),
      });
      if (!upstream.ok || !upstream.body || !upstream.headers.get('Content-Type')?.includes('text/event-stream')) {
        await upstream.body?.cancel();
        return error('NVIDIA could not answer right now.', 502);
      }

      return new Response(upstream.body, {
        headers: {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-store, no-transform',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    } catch {
      return error('NVIDIA could not answer right now.', 502);
    }
  },
};

