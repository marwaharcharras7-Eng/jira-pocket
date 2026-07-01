type Message = { role: "system" | "user" | "assistant"; content: string };
type Tool = { type: "function"; function: { name: string; description?: string; parameters?: unknown } };

export type AIResult = { content: string | null; toolCall: { name: string; args: unknown } | null };

async function parseJsonSafe<T = any>(res: Response): Promise<T> {
  try {
    return (await res.json()) as T;
  } catch {
    const text = await res.text().catch(() => "");
    throw new Error(`Invalid JSON response: ${text}`);
  }
}

function extractToolCall(data: any): { name: string; args: unknown } | null {
  const fn = data?.choices?.[0]?.message?.tool_calls?.[0]?.function;
  if (!fn) return null;
  try {
    return { name: fn.name ?? "", args: fn.arguments ? JSON.parse(fn.arguments) : {} };
  } catch {
    return null;
  }
}

export async function callGroq(opts: {
  messages: Message[];
  model?: string;
  temperature?: number;
  apiKey?: string;
  tools?: Tool[];
  tool_choice?: unknown;
}): Promise<AIResult> {
  const key = opts.apiKey ?? process.env.GROQ_API_KEY;
  if (!key) throw new Error("GROQ_API_KEY is not set");

  const url = "https://api.groq.com/openai/v1/chat/completions";
  const body: Record<string, unknown> = {
    model: opts.model ?? "llama-3.3-70b-versatile",
    messages: opts.messages,
    temperature: opts.temperature ?? 0.2,
  };
  if (opts.tools && opts.tools.length > 0) body.tools = opts.tools;
  if (opts.tool_choice) body.tool_choice = opts.tool_choice;

  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    if (res.status === 429) throw new Error("AI rate limit reached");
    const txt = await res.text().catch(() => "");
    throw new Error(`Groq error ${res.status}: ${txt}`);
  }

  const data = await parseJsonSafe<any>(res);
  return {
    content: data?.choices?.[0]?.message?.content ?? null,
    toolCall: extractToolCall(data),
  };
}

export async function callOpenRouter(opts: {
  messages: Message[];
  model?: string;
  temperature?: number;
  apiKey?: string;
  tools?: Tool[];
  tool_choice?: unknown;
}): Promise<AIResult> {
  const key = opts.apiKey ?? process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is not set");

  const model = opts.model ?? "meta-llama/llama-3.1-8b-instruct:free";
  const url = "https://openrouter.ai/api/v1/chat/completions";
  const body: Record<string, unknown> = {
    model,
    messages: opts.messages,
    temperature: opts.temperature ?? 0.2,
  };
  if (opts.tools && opts.tools.length > 0) body.tools = opts.tools;
  if (opts.tool_choice) body.tool_choice = opts.tool_choice;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://jira-pocket.app",
      "X-Title": "Jira Pocket",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    if (res.status === 429) throw new Error("AI rate limit reached");
    const txt = await res.text().catch(() => "");
    throw new Error(`OpenRouter error ${res.status}: ${txt}`);
  }

  const data = await parseJsonSafe<any>(res);
  return {
    content: data?.choices?.[0]?.message?.content ?? null,
    toolCall: extractToolCall(data),
  };
}
