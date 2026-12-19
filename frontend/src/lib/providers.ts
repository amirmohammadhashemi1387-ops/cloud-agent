export type ProviderId =
  | "openai" | "openrouter" | "groq" | "together" | "deepseek" | "mistral" | "cerebras" | "gemini" | "custom";

export interface ProviderPreset {
  id: ProviderId;
  name: string; // brand names are not translated (except "custom")
  baseUrl: string;
  model: string;
}

// Same endpoints and defaults as the original app.
export const PROVIDERS: ProviderPreset[] = [
  { id: "openai", name: "OpenAI", baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini" },
  { id: "openrouter", name: "OpenRouter", baseUrl: "https://openrouter.ai/api/v1", model: "openai/gpt-4o-mini" },
  { id: "groq", name: "Groq", baseUrl: "https://api.groq.com/openai/v1", model: "llama-3.3-70b-versatile" },
  { id: "together", name: "Together AI", baseUrl: "https://api.together.xyz/v1", model: "meta-llama/Llama-3.3-70B-Instruct-Turbo" },
  { id: "deepseek", name: "DeepSeek", baseUrl: "https://api.deepseek.com", model: "deepseek-chat" },
  { id: "mistral", name: "Mistral", baseUrl: "https://api.mistral.ai/v1", model: "mistral-small-latest" },
  { id: "cerebras", name: "Cerebras", baseUrl: "https://api.cerebras.ai/v1", model: "llama-3.3-70b" },
  { id: "gemini", name: "Google Gemini", baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai/", model: "models/gemini-3.8-flash" },
  { id: "custom", name: "Custom", baseUrl: "", model: "" },
];

export const providerById = (id: ProviderId): ProviderPreset =>
  PROVIDERS.find((p) => p.id === id) ?? PROVIDERS[PROVIDERS.length - 1];

/**
 * Only distinctive prefixes are recognised. Ambiguous formats (e.g. plain `sk-`)
 * are never guessed, so a key is never routed to an unrelated provider.
 */
export function detectProviderFromKey(rawKey: string): ProviderId | null {
  const key = rawKey.trim();
  if (key.startsWith("sk-or-v1-")) return "openrouter";
  if (key.startsWith("gsk_")) return "groq";
  if (key.startsWith("AIza")) return "gemini";
  if (key.startsWith("sk-proj-") || key.startsWith("sk-svcacct-")) return "openai";
  return null;
}

export const FILE_EXTENSIONS = [
  ".txt", ".md", ".json", ".csv", ".py", ".js", ".ts", ".jsx", ".tsx", ".html", ".css",
  ".xml", ".yaml", ".yml", ".toml", ".sql", ".sh", ".docx", ".pdf",
];
export const MAX_FILE_BYTES = 10 * 1024 * 1024;


/** Models intended for text chat. Specialized audio, moderation and embedding
 * endpoints may appear in provider model catalogs but reject chat completions. */
export function isChatCompatibleModel(model: string): boolean {
  const id = model.toLowerCase();
  return !/(^|[\/_-])(whisper|orpheus|tts|text-to-speech|speech|audio|transcri(?:be|ption)|asr|diariz|embedding|embed|rerank|moderation|prompt-guard|guard)([\/_-]|$)/i.test(id);
}
