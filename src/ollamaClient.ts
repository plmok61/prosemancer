import * as vscode from 'vscode';

export interface Message {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

function getConfig() {
  const config = vscode.workspace.getConfiguration('prosemancer');
  return {
    endpoint: config.get<string>('ollama.endpoint', 'http://localhost:11434'),
    model: config.get<string>('ollama.model', 'mistral'),
    maxTokens: config.get<number>('completion.maxTokens', 300),
  };
}

export async function streamCompletion(
  messages: Message[],
  onChunk: (text: string) => void,
  signal: AbortSignal
): Promise<void> {
  const { endpoint, model, maxTokens } = getConfig();

  const response = await fetch(`${endpoint}/v1/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, messages, max_tokens: maxTokens, stream: true }),
    signal,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Ollama returned ${response.status}: ${text}`);
  }

  if (!response.body) {
    throw new Error('No response body from Ollama');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    for (const line of decoder.decode(value, { stream: true }).split('\n')) {
      if (!line.startsWith('data: ')) continue;
      const data = line.slice(6).trim();
      if (data === '[DONE]') return;
      try {
        const text = JSON.parse(data)?.choices?.[0]?.delta?.content;
        if (text) onChunk(text);
      } catch {
        // skip malformed SSE chunks
      }
    }
  }
}

export async function getCompletion(messages: Message[], signal: AbortSignal): Promise<string> {
  const chunks: string[] = [];
  await streamCompletion(messages, (chunk) => chunks.push(chunk), signal);
  return chunks.join('');
}

export async function checkConnection(): Promise<{ ok: boolean; model: string }> {
  const { endpoint, model } = getConfig();
  try {
    const response = await fetch(`${endpoint}/api/tags`, {
      signal: AbortSignal.timeout(3000),
    });
    return { ok: response.ok, model };
  } catch {
    return { ok: false, model };
  }
}
