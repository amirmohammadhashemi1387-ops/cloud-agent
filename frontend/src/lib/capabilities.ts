import type { ProviderId } from "./providers";

export type ThinkingLevel = "low" | "normal" | "high";

/**
 * Conservative capability registry. Only expose controls for combinations whose
 * API contract is known; do not infer support from arbitrary model names.
 */
export function supportsThinkingLevel(providerId: ProviderId, model: string): boolean {
  const id = model.trim().toLowerCase();
  if (providerId === "openai") return /^(o1|o3|o4)(-|$)/.test(id) || /^gpt-5([.-]|$)/.test(id);
  if (providerId === "groq") return /^openai\/gpt-oss-(20b|120b|safeguard-20b)$/.test(id);
  if (providerId === "gemini") return /^(models\/)?gemini-(2\.5|3([.-]|$)|4([.-]|$)|helium([.-]|$))/.test(id);
  return false;
}

// Documentation hints only. A successful text probe does not verify tools.
export function capability(model: string, provider: ProviderId) {
  if (provider === "openai" && model === "gpt-4o-mini")
    return { vision: true, label: "Vision · Tools (docs)" };
  if (provider === "groq" && model === "llama-3.3-70b-versatile")
    return { vision: false, label: "Text only · Tools (docs)" };
  if (provider === "groq" && ["openai/gpt-oss-20b", "openai/gpt-oss-120b", "openai/gpt-oss-safeguard-20b"].includes(model))
    return { vision: false, label: "Text only · Tools ?" };
  return { vision: undefined, label: "Vision ? · Tools ?" };
}
