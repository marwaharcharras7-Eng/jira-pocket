import { callGroq, callOpenRouter, type AIResult } from "./ai-providers.js";
import { logger } from "./logger.js";

type Message = { role: "system" | "user" | "assistant"; content: string };

async function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

type CallAIOpts = {
  messages: Message[];
  model?: string;
  tools?: unknown[];
  tool_choice?: unknown;
  temperature?: number;
  retries?: number;
  provider?: "groq" | "openrouter" | "gemini" | string;
};

const cache = new Map<string, { value: string | null; expiresAt: number }>();

function cacheKey(provider: string, model: string | undefined, messages: Message[]) {
  return `${provider}:${model ?? ""}:${JSON.stringify(messages)}`;
}

function getFromCache(key: string) {
  const e = cache.get(key);
  if (!e) return null;
  if (Date.now() > e.expiresAt) {
    cache.delete(key);
    return null;
  }
  return e.value;
}

function setCache(key: string, value: string | null, ttl = 60000) {
  cache.set(key, { value, expiresAt: Date.now() + ttl });
}

async function callGemini(opts: CallAIOpts): Promise<AIResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set");

  const body: Record<string, unknown> = {
    model: opts.model ?? "gemini-2.0-flash",
    messages: opts.messages,
  };
  if (opts.tools) body.tools = opts.tools;
  if (opts.tool_choice) body.tool_choice = opts.tool_choice;
  if (opts.temperature != null) body.temperature = opts.temperature;

  const res = await fetch("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (res.status === 429) throw new Error("AI rate limit reached. Try again in a moment.");
  if (res.status === 401) throw new Error("Invalid Gemini API key. Check your GEMINI_API_KEY environment variable.");
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Gemini error ${res.status}: ${text}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{
      message?: {
        content?: string | null;
        tool_calls?: Array<{ function?: { name?: string; arguments?: string } }>;
      };
    }>;
  };

  const message = data.choices?.[0]?.message;
  let toolCall: { name: string; args: unknown } | null = null;
  if (message?.tool_calls?.[0]?.function) {
    const fn = message.tool_calls[0].function;
    try {
      toolCall = { name: fn.name ?? "", args: fn.arguments ? JSON.parse(fn.arguments) : {} };
    } catch {
      toolCall = null;
    }
  }
  return { content: message?.content ?? null, toolCall };
}

export async function callAI(opts: CallAIOpts): Promise<AIResult> {
  const envDefault = process.env.AI_PROVIDER_DEFAULT;
  const provider = (opts.provider ?? envDefault ?? "groq").toLowerCase();
  const model = opts.model;
  const maxRetries = opts.retries ?? 3;
  const ttl = Number(process.env.AI_CACHE_TTL_MS ?? 60000);

  const key = cacheKey(provider, model, opts.messages);
  const cached = getFromCache(key);
  if (cached !== null) return { content: cached, toolCall: null };

  const sharedOpts = {
    messages: opts.messages as Message[],
    model,
    temperature: opts.temperature,
    tools: opts.tools as any,
    tool_choice: opts.tool_choice,
  };

  let lastError = "";
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (attempt > 0) await sleep(Math.min(2000 * Math.pow(2, attempt - 1), 10000));

    try {
      let result: AIResult;

      if (provider === "groq") {
        result = await callGroq(sharedOpts);
      } else if (provider === "openrouter") {
        result = await callOpenRouter(sharedOpts);
      } else if (provider === "gemini") {
        result = await callGemini(opts);
      } else {
        throw new Error(`Unknown provider: ${provider}`);
      }

      setCache(key, result.content, ttl);
      return result;
    } catch (err: any) {
      const msg: string = err?.message ?? "";

      if (msg.includes("rate limit")) {
        lastError = msg;
        logger.warn({ provider, attempt }, "Rate limit hit, retrying…");
        continue;
      }

      logger.error({ err, provider, attempt }, "AI call failed");

      if (attempt < maxRetries) continue;
      throw err;
    }
  }

  throw new Error(lastError || "AI request failed after retries.");
}
