export async function streamHostedCopilot(
  prompt: string,
  onText: (text: string) => void,
  signal: AbortSignal,
): Promise<void> {
  const response = await fetch('/api/copilot', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt }),
    signal,
  });

  if (!response.ok || !response.body || !response.headers.get('Content-Type')?.includes('text/event-stream')) {
    const body = await response.json().catch(() => null);
    throw new Error(typeof body?.error === 'string' ? body.error : 'Hosted Copilot is currently unavailable.');
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  let answer = '';
  let finished = false;

  function handleLine(line: string) {
    if (!line.startsWith('data:')) return;
    const data = line.slice(5).trim();
    if (!data) return;
    if (data === '[DONE]') {
      finished = true;
      return;
    }
    const chunk = JSON.parse(data);
    if (chunk.error) throw new Error('NVIDIA interrupted the response.');
    const choice = chunk.choices?.[0];
    if (typeof choice?.delta?.content === 'string') {
      answer += choice.delta.content;
      onText(answer);
    }
  }

  try {
    while (!finished) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += value;
      let newline = buffer.indexOf('\n');
      while (newline >= 0 && !finished) {
        handleLine(buffer.slice(0, newline));
        buffer = buffer.slice(newline + 1);
        newline = buffer.indexOf('\n');
      }
    }
    if (!finished && buffer) handleLine(buffer);
    if (!finished || !answer.trim()) throw new Error('NVIDIA returned an incomplete answer.');
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

