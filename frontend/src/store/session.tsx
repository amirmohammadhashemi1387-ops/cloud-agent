import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode,
} from "react";
import {
  ApiError, KeyError, fetchModels, probeModel, sendChat, runBrowserTask, type Creds, type HistoryItem,
} from "@/lib/api";
import { PROVIDERS, detectProviderFromKey, isChatCompatibleModel, providerById, type ProviderId } from "@/lib/providers";
import type { ThinkingLevel } from "@/lib/capabilities";

/**
 * Session store. Everything here lives in memory only:
 * API keys are never written to localStorage/sessionStorage/cookies/URLs.
 * Each provider owns its own key; a key is only ever read for requests to that provider.
 */

export type TestState = "testing" | "ok" | "fail";
export interface TestResult { state: TestState; error?: unknown }

export interface ProviderSlot {
  apiKey: string;
  baseUrl: string; // only used for "custom"; presets use their fixed URL
  models: string[];
  loading: boolean;
  loadError?: unknown;
  loadedAt?: number;
  results: Record<string, TestResult>;
  progress: { done: number; total: number } | null;
}

export interface ActiveModel { providerId: ProviderId; model: string }

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  state: "pending" | "done" | "error";
  error?: unknown;
  model?: string;
  retry?: { files: File[]; browserMode: boolean; thinkingLevel: ThinkingLevel };
  files?: Array<{ name: string; type: string; size: number }>;
}

interface Session {
  providers: Record<ProviderId, ProviderSlot>;
  selectedProvider: ProviderId;
  active: ActiveModel | null;
  messages: ChatMessage[];
  chatBusy: boolean;
  hasChatted: boolean;
}

const emptySlot = (): ProviderSlot => ({ apiKey: "", baseUrl: "", models: [], loading: false, results: {}, progress: null });
const initialSession = (): Session => ({
  providers: Object.fromEntries(PROVIDERS.map((p) => [p.id, emptySlot()])) as Record<ProviderId, ProviderSlot>,
  selectedProvider: "openai",
  active: null,
  messages: [],
  chatBusy: false,
  hasChatted: false,
});

export interface HealthyModel { providerId: ProviderId; model: string }

export interface DetectResult { kind: "empty" | "none" | "moved" | "same"; provider?: ProviderId }

interface SessionApi {
  state: Session;
  /** Mutable form drafts: survive tab switches and language changes without re-rendering. */
  drafts: MutableRefObject<Record<string, unknown>>;
  baseUrlOf: (id: ProviderId) => string;
  healthyModels: HealthyModel[];
  keyedProviders: number;
  selectProvider: (id: ProviderId) => void;
  setApiKey: (id: ProviderId, key: string) => void;
  setBaseUrl: (id: ProviderId, url: string) => void;
  detectKey: (id: ProviderId) => DetectResult;
  loadModels: (id: ProviderId) => Promise<boolean>;
  testModels: (id: ProviderId, models: string[]) => Promise<void>;
  stopTests: (id: ProviderId) => void;
  setActive: (providerId: ProviderId, model: string) => void;
  resolveCreds: (m: ActiveModel | null) => Creds;
  sendMessage: (text: string, files?: File[], browserMode?: boolean, thinkingLevel?: ThinkingLevel) => Promise<boolean>;
  retryMessage: (id: string) => void;
  stopChat: () => void;
  newChat: () => void;
  clearSession: () => void;
}

const SessionContext = createContext<SessionApi | null>(null);
let seq = 0;
const uid = () => `m${Date.now().toString(36)}${(seq++).toString(36)}`;

function validateBase(url: string): string {
  const clean = url.trim();
  if (!clean) throw new KeyError("prov.err.base");
  if (!/^https:\/\//i.test(clean)) throw new KeyError("prov.err.https");
  return clean;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Session>(initialSession);
  const stateRef = useRef(state);
  stateRef.current = state;
  const drafts = useRef<Record<string, unknown>>({});
  const testAbort = useRef<Partial<Record<ProviderId, AbortController>>>({});
  const loadAbort = useRef<Partial<Record<ProviderId, AbortController>>>({});
  const providerVersion = useRef<Partial<Record<ProviderId, number>>>({});
  const invalidateProvider = useCallback((id: ProviderId) => {
    providerVersion.current[id] = (providerVersion.current[id] ?? 0) + 1;
    testAbort.current[id]?.abort();
    loadAbort.current[id]?.abort();
    delete testAbort.current[id];
    delete loadAbort.current[id];
  }, []);
  const chatAbort = useRef<AbortController | null>(null);

  const patchSlot = useCallback((id: ProviderId, fn: (s: ProviderSlot) => ProviderSlot) => {
    setState((s) => ({ ...s, providers: { ...s.providers, [id]: fn(s.providers[id]) } }));
  }, []);

  const baseUrlOf = useCallback(
    (id: ProviderId) => (id === "custom" ? stateRef.current.providers.custom.baseUrl : providerById(id).baseUrl),
    [],
  );

  const selectProvider = useCallback((id: ProviderId) => setState((s) => ({ ...s, selectedProvider: id })), []);

  const setApiKey = useCallback((id: ProviderId, key: string) => {
    if (key.trim() !== stateRef.current.providers[id].apiKey.trim()) invalidateProvider(id);
    setState((s) => {
      const prev = s.providers[id];
      // A different key invalidates earlier health results (they were measured with another credential).
      const changed = key.trim() !== prev.apiKey.trim();
      const slot: ProviderSlot = { ...prev, apiKey: key, models: changed ? [] : prev.models, results: changed ? {} : prev.results, loadError: undefined, loading: changed ? false : prev.loading, progress: changed ? null : prev.progress };
      const next: Session = { ...s, providers: { ...s.providers, [id]: slot } };
      // First key entered and nothing chosen yet: use the provider's default model (same as the original app).
      if (!s.active && key.trim() && id !== "custom" && providerById(id).model) {
        next.active = { providerId: id, model: providerById(id).model };
      }
      return next;
    });
  }, [invalidateProvider]);

  const setBaseUrl = useCallback((id: ProviderId, url: string) => {
    if (url.trim() !== stateRef.current.providers[id].baseUrl.trim()) invalidateProvider(id);
    patchSlot(id, (p) => ({ ...p, baseUrl: url, models: [], results: {}, progress: null, loading: false, loadError: undefined }));
  }, [patchSlot, invalidateProvider]);

  const detectKey = useCallback((id: ProviderId): DetectResult => {
    const key = stateRef.current.providers[id].apiKey.trim();
    if (!key) return { kind: "empty" };
    const found = detectProviderFromKey(key);
    if (!found) return { kind: "none" };
    if (found === id) return { kind: "same", provider: found };
    // Move the key so it is never kept on (or sent to) the wrong provider.
    invalidateProvider(id);
    invalidateProvider(found);
    setState((s) => {
      const providers = { ...s.providers };
      providers[id] = { ...providers[id], apiKey: "" };
      providers[found] = { ...providers[found], apiKey: key, results: {}, loadError: undefined };
      const active = !s.active || s.active.providerId === id
        ? { providerId: found, model: providerById(found).model }
        : s.active;
      return { ...s, providers, selectedProvider: found, active };
    });
    return { kind: "moved", provider: found };
  }, [invalidateProvider]);

  const resolveCreds = useCallback((m: ActiveModel | null): Creds => {
    if (!m || !m.model.trim()) throw new KeyError("chat.err.noModel");
    const slot = stateRef.current.providers[m.providerId];
    const apiKey = slot.apiKey.trim();
    if (!apiKey) throw new KeyError("chat.err.noKey");
    const baseUrl = m.providerId === "custom" ? validateBase(slot.baseUrl) : providerById(m.providerId).baseUrl;
    return { apiKey, baseUrl, model: m.model.trim() };
  }, []);

  const loadModels = useCallback(async (id: ProviderId) => {
    const slot = stateRef.current.providers[id];
    if (slot.loading) return false;
    const apiKey = slot.apiKey.trim();
    const version = providerVersion.current[id] ?? 0;
    const ctrl = new AbortController();
    try {
      if (!apiKey) throw new KeyError("prov.err.key");
      const baseUrl = id === "custom" ? validateBase(slot.baseUrl) : providerById(id).baseUrl;
      loadAbort.current[id] = ctrl;
      patchSlot(id, (p) => ({ ...p, loading: true, loadError: undefined }));
      const models = await fetchModels(apiKey, baseUrl, { signal: ctrl.signal });
      if (providerVersion.current[id] !== version || loadAbort.current[id] !== ctrl) return false;
      patchSlot(id, (p) => {
        const results: Record<string, TestResult> = {};
        for (const m of models) if (p.results[m] && p.results[m].state !== "testing") results[m] = p.results[m];
        return { ...p, loading: false, models, results, progress: null, loadedAt: Date.now() };
      });
      delete loadAbort.current[id];
      return true;
    } catch (e) {
      if (ctrl.signal.aborted || providerVersion.current[id] !== version) return false;
      if (loadAbort.current[id] === ctrl) delete loadAbort.current[id];
      patchSlot(id, (p) => ({ ...p, loading: false, loadError: e }));
      return false;
    }
  }, [patchSlot]);

  const stopTests = useCallback((id: ProviderId) => testAbort.current[id]?.abort(), []);

  const testModels = useCallback(async (id: ProviderId, models: string[]) => {
    const slot = stateRef.current.providers[id];
    models = models.filter(isChatCompatibleModel);
    if (slot.progress || !models.length) return;
    let baseUrl: string;
    const apiKey = slot.apiKey.trim();
    try {
      if (!apiKey) throw new KeyError("prov.err.key");
      baseUrl = id === "custom" ? validateBase(slot.baseUrl) : providerById(id).baseUrl;
    } catch (e) {
      patchSlot(id, (p) => ({ ...p, loadError: e }));
      return;
    }
    const version = providerVersion.current[id] ?? 0;
    const ctrl = new AbortController();
    testAbort.current[id] = ctrl;
    patchSlot(id, (p) => ({ ...p, loadError: undefined, progress: { done: 0, total: models.length } }));
    for (let i = 0; i < models.length; i++) {
      if (ctrl.signal.aborted || providerVersion.current[id] !== version || testAbort.current[id] !== ctrl) break;
      const model = models[i];
      patchSlot(id, (p) => ({ ...p, results: { ...p.results, [model]: { state: "testing" } } }));
      try {
        await probeModel({ apiKey, baseUrl, model }, { signal: ctrl.signal });
        if (providerVersion.current[id] !== version || testAbort.current[id] !== ctrl) break;
        patchSlot(id, (p) => ({ ...p, results: { ...p.results, [model]: { state: "ok" } } }));
        setState((s) => (s.active ? s : { ...s, active: { providerId: id, model } }));
      } catch (e) {
        if (providerVersion.current[id] !== version || testAbort.current[id] !== ctrl) break;
        if (e instanceof ApiError && e.kind === "aborted") {
          patchSlot(id, (p) => {
            const results = { ...p.results };
            delete results[model];
            return { ...p, results };
          });
          break;
        }
        patchSlot(id, (p) => ({ ...p, results: { ...p.results, [model]: { state: "fail", error: e } } }));
      }
      patchSlot(id, (p) => ({ ...p, progress: p.progress ? { ...p.progress, done: i + 1 } : null }));
    }
    if (providerVersion.current[id] === version && testAbort.current[id] === ctrl) {
      patchSlot(id, (p) => ({ ...p, progress: null }));
      delete testAbort.current[id];
    }
  }, [patchSlot]);

  const setActive = useCallback((providerId: ProviderId, model: string) => {
    setState((s) => ({ ...s, active: { providerId, model } }));
  }, []);

  const historyFrom = (messages: ChatMessage[]): HistoryItem[] =>
    messages
      .filter((m) => m.state === "done" && m.content.trim())
      .slice(-20)
      .map((m) => ({ role: m.role, content: m.content.replace(/data:image\/[^;]+;base64,[A-Za-z0-9+/=]+/g, "[image]").slice(0, 8000) }));

  const runChat = useCallback(async (userMsgId: string, text: string, priorMessages: ChatMessage[], files: File[] = [], browserMode = false, thinkingLevel: ThinkingLevel = "normal") => {
    const ctrl = new AbortController();
    chatAbort.current = ctrl;
    const assistantId = uid();
    const active = stateRef.current.active;
    setState((s) => ({
      ...s,
      chatBusy: true,
      messages: [
        ...s.messages.filter((m) => m.id !== userMsgId).concat([]),
        { id: userMsgId, role: "user", content: text, state: "pending", retry: { files, browserMode, thinkingLevel }, files: files.map((f) => ({ name: f.name, type: f.type, size: f.size })) },
        { id: assistantId, role: "assistant", content: "", state: "pending", model: active?.model },
      ],
    }));
    const finish = (userState: ChatMessage["state"], reply: Partial<ChatMessage>) =>
      setState((s) => ({
        ...s,
        chatBusy: false,
        hasChatted: s.hasChatted || reply.state === "done",
        messages: s.messages.map((m) =>
          m.id === userMsgId ? { ...m, state: userState, retry: userState === "done" ? undefined : m.retry, error: reply.error } :
          m.id === assistantId ? { ...m, ...reply } : m),
      }));
    try {
      const creds = resolveCreds(active);
      let reply: string;
      if (browserMode) {
        const result = await runBrowserTask(creds, text, null, thinkingLevel, { signal: ctrl.signal });
        reply = [result.reply || "وظیفه مرورگر پاسخی برنگرداند.", result.current_url ? `\n\nآدرس فعلی: ${result.current_url}` : "", result.actions?.length ? `\n\nمراحل:\n${result.actions.map((a) => `- ${a}`).join("\n")}` : "", result.note ? `\n\n${result.note}` : ""].join("");
      } else {
        reply = await sendChat(creds, text, historyFrom(priorMessages), files, thinkingLevel, { signal: ctrl.signal });
      }
      if (chatAbort.current !== ctrl) return;
      finish("done", { state: "done", content: reply || "…" });
    } catch (e) {
      if (chatAbort.current !== ctrl) return;
      if (e instanceof ApiError && e.kind === "aborted") {
        // User pressed stop: drop the placeholder, mark the prompt as not delivered so it can be retried.
        setState((s) => ({
          ...s, chatBusy: false,
          messages: s.messages.filter((m) => m.id !== assistantId).map((m) => (m.id === userMsgId ? { ...m, state: "error", error: e } : m)),
        }));
      } else {
        finish("error", { state: "error", error: e });
      }
    } finally {
      if (chatAbort.current === ctrl) chatAbort.current = null;
    }
  }, [resolveCreds]);

  const sendMessage = useCallback(async (text: string, files: File[] = [], browserMode = false, thinkingLevel: ThinkingLevel = "normal") => {
    const trimmed = text.trim();
    if ((!trimmed && !files.length) || stateRef.current.chatBusy || chatAbort.current) return false;
    const prior = stateRef.current.messages;
    void runChat(uid(), trimmed, prior, files, browserMode, thinkingLevel);
    return true;
  }, [runChat]);

  const retryMessage = useCallback((id: string) => {
    const s = stateRef.current;
    if (s.chatBusy || chatAbort.current) return;
    const idx = s.messages.findIndex((m) => m.id === id);
    const msg = s.messages[idx];
    if (!msg || msg.role !== "user") return;
    // Remove the failed user message and its error reply, then resend.
    const rest = s.messages.filter((m, i) => !(i === idx || (i === idx + 1 && m.role === "assistant" && m.state === "error")));
    setState((cur) => ({ ...cur, messages: rest }));
    stateRef.current = { ...s, messages: rest };
    void runChat(uid(), msg.content, rest, msg.retry?.files, msg.retry?.browserMode, msg.retry?.thinkingLevel);
  }, [runChat]);

  const stopChat = useCallback(() => chatAbort.current?.abort(), []);

  const newChat = useCallback(() => {
    chatAbort.current?.abort();
    chatAbort.current = null;
    setState((s) => ({ ...s, messages: [], chatBusy: false }));
  }, []);

  const clearSession = useCallback(() => {
    chatAbort.current?.abort();
    chatAbort.current = null;
    Object.values(testAbort.current).forEach((c) => c?.abort());
    Object.values(loadAbort.current).forEach((c) => c?.abort());
    drafts.current = {};
    setState(initialSession());
  }, []);

  useEffect(() => () => {
    chatAbort.current?.abort();
    chatAbort.current = null;
    Object.values(testAbort.current).forEach((c) => c?.abort());
    Object.values(loadAbort.current).forEach((c) => c?.abort());
  }, []);

  const healthyModels = useMemo<HealthyModel[]>(() => {
    const list: HealthyModel[] = [];
    for (const p of PROVIDERS) {
      for (const [model, r] of Object.entries(state.providers[p.id].results)) {
        if (r.state === "ok" && isChatCompatibleModel(model)) list.push({ providerId: p.id, model });
      }
    }
    return list;
  }, [state.providers]);

  const keyedProviders = useMemo(
    () => PROVIDERS.filter((p) => state.providers[p.id].apiKey.trim()).length,
    [state.providers],
  );

  const api = useMemo<SessionApi>(() => ({
    state, drafts, baseUrlOf, healthyModels, keyedProviders, selectProvider, setApiKey, setBaseUrl, detectKey,
    loadModels, testModels, stopTests, setActive, resolveCreds, sendMessage, retryMessage, stopChat, newChat, clearSession,
  }), [state, baseUrlOf, healthyModels, keyedProviders, selectProvider, setApiKey, setBaseUrl, detectKey, loadModels,
    testModels, stopTests, setActive, resolveCreds, sendMessage, retryMessage, stopChat, newChat, clearSession]);

  return <SessionContext.Provider value={api}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionApi {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used inside SessionProvider");
  return ctx;
}

/** Persist any value across route changes (in memory only; cleared with the session). */
export function usePersisted<T>(key: string, initial: T): [T, (v: T) => void] {
  const { drafts } = useSession();
  const [value, setValue] = useState<T>(() => (key in drafts.current ? (drafts.current[key] as T) : initial));
  const set = useCallback((v: T) => { drafts.current[key] = v; setValue(v); }, [drafts, key]);
  return [value, set];
}

export function useDraft(key: string, initial = ""): [string, (v: string) => void] {
  return usePersisted<string>(key, initial);
}
