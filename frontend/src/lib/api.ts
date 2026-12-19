import type { MessageKey } from "@/i18n/locales/en";

/**
 * Thin client for the existing Worker → FastAPI endpoints.
 * Endpoints, payload shapes and response shapes are unchanged:
 *   GET  /api/health
 *   POST /api/models        { api_key, base_url }
 *   POST /api/chat          { api_key, base_url, model, message, history, max_tokens? }
 *   POST /api/browser/task  { api_key, base_url, model, task, start_url }
 *   POST /api/files/edit    multipart: file, instruction, api_key, base_url, model
 *
 * Secrets travel only in request bodies (never URLs) and are redacted from any error text.
 */

export type ApiErrorKind = "network" | "timeout" | "http" | "aborted";

export class ApiError extends Error {
  kind: ApiErrorKind;
  status: number;
  detail: string;
  constructor(kind: ApiErrorKind, status = 0, detail = "") {
    super(detail || kind);
    this.kind = kind;
    this.status = status;
    this.detail = detail;
  }
}

/** Client-side validation failure with a translatable message. */
export class KeyError extends Error {
  key: MessageKey;
  constructor(key: MessageKey) {
    super(key);
    this.key = key;
  }
}

export interface RequestOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  /** Values that must never appear in surfaced error text. */
  secrets?: string[];
}

function redact(text: string, secrets: string[] = []): string {
  let out = text;
  for (const s of secrets) if (s && s.length >= 6) out = out.split(s).join("•••");
  return out;
}

async function request(path: string, init: RequestInit, opts: RequestOptions = {}): Promise<Response> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, opts.timeoutMs ?? 75_000);
  const onAbort = () => controller.abort();
  if (opts.signal) {
    if (opts.signal.aborted) controller.abort();
    else opts.signal.addEventListener("abort", onAbort, { once: true });
  }
  let response: Response;
  try {
    response = await fetch(path, { ...init, cache: "no-store", signal: controller.signal });
  } catch {
    if (timedOut) throw new ApiError("timeout");
    if (opts.signal?.aborted) throw new ApiError("aborted");
    throw new ApiError("network");
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener("abort", onAbort);
  }
  if (!response.ok) {
    let detail = "";
    const raw = await response.text().catch(() => "");
    if (raw) {
      try {
        const payload = JSON.parse(raw);
        detail = typeof payload.detail === "string" ? payload.detail : typeof payload.error === "string" ? payload.error : "";
      } catch {
        detail = "";
      }
    }
    throw new ApiError("http", response.status, redact(detail, opts.secrets));
  }
  return response;
}

const json = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

export interface Creds {
  apiKey: string;
  baseUrl: string;
  model: string;
}

export interface HealthResult { ok: boolean; ms: number; status: number }

export async function checkHealth(signal?: AbortSignal): Promise<HealthResult> {
  const t0 = performance.now();
  try {
    await request("/api/health", { method: "GET" }, { signal, timeoutMs: 12_000 });
    return { ok: true, ms: Math.round(performance.now() - t0), status: 200 };
  } catch (e) {
    if (e instanceof ApiError && e.kind === "aborted") throw e;
    return { ok: false, ms: Math.round(performance.now() - t0), status: e instanceof ApiError ? e.status : 0 };
  }
}

export async function fetchModels(apiKey: string, baseUrl: string, opts: RequestOptions = {}): Promise<string[]> {
  const res = await request("/api/models", json({ api_key: apiKey, base_url: baseUrl }), { ...opts, secrets: [apiKey] });
  const data = await res.json();
  return Array.isArray(data.models) ? data.models.filter((m: unknown): m is string => typeof m === "string") : [];
}

export interface HistoryItem { role: "user" | "assistant"; content: string }

export async function sendChat(
  c: Creds, message: string, history: HistoryItem[], files: File[] = [],
  thinkingLevel: "low" | "normal" | "high" = "normal", opts: RequestOptions = {},
): Promise<string> {
  const form = new FormData();
  form.append("api_key", c.apiKey);
  form.append("base_url", c.baseUrl || "");
  form.append("model", c.model);
  form.append("thinking_level", thinkingLevel);
  form.append("message", message);
  form.append("history", JSON.stringify(history));
  for (const file of files) form.append("files", file, file.name);
  const res = await request("/api/chat", { method: "POST", body: form }, { ...opts, secrets: [c.apiKey], timeoutMs: 180_000 });
  const data = await res.json();
  if (typeof data.reply !== "string" || !data.reply.trim()) throw new ApiError("http", 502, "EMPTY_REPLY");
  return data.reply;
}

/** Low-token health probe, same payload as the original lab. */
export async function probeModel(c: Creds, opts: RequestOptions = {}): Promise<void> {
  const form = new FormData();
  form.append("api_key", c.apiKey);
  form.append("base_url", c.baseUrl || "");
  form.append("model", c.model);
  form.append("message", "OK");
  form.append("history", "[]");
  form.append("max_tokens", "2");
  const res = await request("/api/chat", { method: "POST", body: form }, { ...opts, secrets: [c.apiKey], timeoutMs: 45_000 });
  const data = await res.json();
  if (typeof data.reply !== "string" || !data.reply.trim()) throw new ApiError("http", 200, "EMPTY_REPLY");
}

export interface BrowserResult {
  reply?: string; page_title?: string; current_url?: string; actions?: string[]; note?: string;
}

export async function runBrowserTask(
  c: Creds, task: string, startUrl: string | null,
  thinkingLevel: "low" | "normal" | "high" = "normal", opts: RequestOptions = {},
): Promise<BrowserResult> {
  const res = await request(
    "/api/browser/task",
    json({ api_key: c.apiKey, base_url: c.baseUrl || null, model: c.model, task, start_url: startUrl, thinking_level: thinkingLevel }),
    { ...opts, secrets: [c.apiKey], timeoutMs: 210_000 },
  );
  return res.json();
}

export async function editFile(
  c: Creds, file: File, instruction: string, opts: RequestOptions = {},
): Promise<{ blob: Blob; filename: string }> {
  const form = new FormData();
  form.append("file", file);
  form.append("instruction", instruction);
  form.append("api_key", c.apiKey);
  form.append("base_url", c.baseUrl || "");
  form.append("model", c.model);
  const res = await request("/api/files/edit", { method: "POST", body: form }, { ...opts, secrets: [c.apiKey], timeoutMs: 120_000 });
  const blob = await res.blob();
  const disposition = res.headers.get("content-disposition") || "";
  const encoded = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  const ascii = disposition.match(/filename="([^"]+)"/i)?.[1];
  let filename = ascii || "edited-file";
  if (encoded) { try { filename = decodeURIComponent(encoded); } catch { /* keep ascii */ } }
  return { blob, filename };
}

/** Turn any thrown value into a localized, key-free message. */
export function describeError(e: unknown, t: (k: MessageKey, v?: Record<string, string | number>) => string): string {
  if (e instanceof KeyError) return t(e.key);
  if (!(e instanceof ApiError)) return t("err.generic");
  if (e.kind === "network") return t("err.network");
  if (e.kind === "timeout") return t("err.timeout");
  if (e.kind === "aborted") return t("err.generic");
  if (e.detail === "EMPTY_REPLY") return t("prov.err.empty");
  if (e.status === 502 && e.detail.includes("مرحله")) return e.detail;
  const cls = e.detail.match(/:\s*([A-Za-z]+(?:Error|Exception))\s*$/)?.[1];
  if (cls) {
    if (/^(Authentication|PermissionDenied)Error$/.test(cls)) return t("err.auth");
    if (cls === "RateLimitError") return t("err.rate");
    if (cls === "NotFoundError") return t("err.notFound");
    if (/^(BadRequest|UnprocessableEntity)Error$/.test(cls)) return t("err.badRequest");
    return t("err.provider", { name: cls });
  }
  if (e.status === 429) return t("err.rate");
  if (e.status === 403) return t("err.auth");
  if (e.status === 504) return t("err.timeout");
  if (e.status === 503 || e.status === 401) return t("err.unconfigured");
  if (e.status === 413) return t("err.tooLarge");
  if (e.status === 415) return e.detail || t("err.unsupported");
  if (e.detail && e.status >= 400 && e.status < 500) return e.detail; // backend validation text, shown as-is
  return t("err.http", { status: e.status });
}


export interface SystemLogEntry {
  timestamp: string;
  service: string;
  category: "chat" | "browser" | "files" | "providers" | "system";
  method: string;
  status: number;
  duration_ms: number;
  code: string;
  request_id?: string;
  stage?: string;
  error_type?: string;
  provider?: string;
  model?: string;
}

export async function fetchSystemLogs(signal?: AbortSignal): Promise<SystemLogEntry[]> {
  const response = await request("/api/logs", { method: "GET" }, { signal, timeoutMs: 12_000 });
  const payload = await response.json();
  return Array.isArray(payload.logs) ? payload.logs.filter((item: unknown): item is SystemLogEntry => {
    if (!item || typeof item !== "object") return false;
    const row = item as Record<string, unknown>;
    return typeof row.timestamp === "string" && typeof row.service === "string" &&
      typeof row.category === "string" && typeof row.method === "string" &&
      typeof row.status === "number" && typeof row.duration_ms === "number" && typeof row.code === "string";
  }) : [];
}
