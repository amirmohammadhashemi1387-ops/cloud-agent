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
  return false;
}
