import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useI18n } from "@/i18n";
import { Lottie } from "@/anim/Lottie";
import { prefersReducedMotion } from "@/anim/anime";
import { CopyButton } from "@/components/CopyButton";
import { Dialog } from "@/components/Dialog";
import { Icon, Logo } from "@/components/Icon";
import { Markdown } from "@/components/Markdown";
import { ModelPicker } from "@/components/ModelPicker";
import { FieldError, Spinner } from "@/components/ui";
import { FILE_EXTENSIONS, MAX_FILE_BYTES } from "@/lib/providers";
import { ApiError, describeError } from "@/lib/api";
import { hrefFor } from "@/lib/route";
import { capability, supportsThinkingLevel, type ThinkingLevel } from "@/lib/capabilities";
import { useDraft, usePersisted, useSession, type ChatMessage } from "@/store/session";

const MAX = 12000;

function AssistantMessage({ m }: { m: ChatMessage }) {
  const { t } = useI18n();
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 flex-none"><Logo size={26} /></span>
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center gap-2 text-[12.5px]" style={{ color: "var(--fg-subtle)" }}>
          <span className="font-semibold" style={{ color: "var(--fg-muted)" }}>{t("chat.agent")}</span>
          {m.model && <span className="mono ltr-text truncate">{m.model}</span>}
        </div>
        {m.state === "pending" && (
          <div className="flex items-center gap-2 py-1" style={{ color: "var(--fg-muted)" }}>
            <Lottie kind="dots" size={44} />
            <span className="text-[14px]">{t("chat.processing")}</span>
          </div>
        )}
        {m.state === "error" && !m.files?.length && (
          <div role="alert" className="flex items-start gap-2.5 rounded-[var(--radius)] border p-3 text-[14px]" style={{ borderColor: "color-mix(in srgb, var(--danger) 45%, transparent)", background: "var(--danger-soft)", color: "var(--fg)" }}>
            <Icon name="alert" size={18} style={{ color: "var(--danger)", marginTop: 2 }} />
            <span><ErrorText error={m.error} /></span>
          </div>
        )}
        {m.state === "done" && (
          <>
            <Markdown>{m.content}</Markdown>
            <div className="mt-1.5 -ms-2"><CopyButton text={m.content} label={t("chat.copyReply")} showLabel /></div>
          </>
        )}
      </div>
    </div>
  );
}

function ErrorText({ error }: { error: unknown }) {
  const { t } = useI18n();
  return <>{describeError(error, t)}</>;
}

function UserMessage({ m, onRetry, busy }: { m: ChatMessage; onRetry: () => void; busy: boolean }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="msg-user max-w-[88%] text-[15px] sm:max-w-[80%]" dir="auto" style={{ overflowWrap: "anywhere" }}>
        {m.content && <div className="whitespace-pre-wrap">{m.content}</div>}
        {!!m.files?.length && <div className="mt-2 flex flex-wrap gap-1.5">{m.files.map((file, i) => <span key={file.name + i} className="chip max-w-full" title={file.name}><Icon name="file" size={13} /><span className="truncate">{file.name}</span></span>)}</div>}
      </div>
      {m.state === "pending" && (
        <span className="flex items-center gap-1.5 text-[12px]" style={{ color: "var(--fg-subtle)" }}>
          <Spinner size={11} /> {t("chat.state.sending")}
        </span>
      )}
      {m.state === "error" && (
        <span className="flex items-center gap-2 text-[12px]" style={{ color: "var(--danger)" }}>
          <Icon name="alert" size={13} /> {t("chat.failed")}
          <button type="button" className="btn btn-quiet btn-sm" style={{ minHeight: 28, padding: "0 8px" }} onClick={onRetry} disabled={busy}>
            <Icon name="refresh" size={13} /> {t("common.retry")}
          </button>
        </span>
      )}
    </div>
  );
}

export default function Chat() {
  const { t, n } = useI18n();
  const s = useSession();
  const { state } = s;
  const [draft, setDraft] = useDraft("chat");
  const [localError, setLocalError] = useState<unknown>(null);
  const [confirmNew, setConfirmNew] = useState(false);
  const [atBottom, setAtBottom] = useState(true);
  const [files, setFiles] = usePersisted<File[]>("chat.files", []);
  const [browserMode, setBrowserMode] = useState(false);
  const [thinkingLevel, setThinkingLevel] = useState<ThinkingLevel>("normal");
  const [thinkingMenuOpen, setThinkingMenuOpen] = useState(false);
  const [composerExpanded, setComposerExpanded] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const stick = useRef(true);

  const { messages, chatBusy, active } = state;
  const caps = active && capability(active.model, active.providerId);
  useEffect(() => { setBrowserMode(false); }, [active?.model, active?.providerId]);
  const lastError = messages[messages.length - 1]?.error;
  useEffect(() => {
    if (lastError instanceof ApiError && lastError.status === 422) setBrowserMode(false);
  }, [lastError]);
  const attach = (picked: File[]) => {
    if (chatBusy || browserMode) return;
    const next = [...files, ...picked];
    if (next.length > 8 || next.some(f => f.size > MAX_FILE_BYTES) || next.reduce((n, f) => n + f.size, 0) > 2 * MAX_FILE_BYTES)
      return setLocalError(new ApiError("http", 400, "حداکثر ۸ فایل، هر فایل ۱۰ و مجموع ۲۰ مگابایت."));
    if (next.some(f => !f.size || !(FILE_EXTENSIONS.some(ext => f.name.toLowerCase().endsWith(ext)) || ["image/png", "image/jpeg", "image/webp", "image/gif"].includes(f.type))))
      return setLocalError(new ApiError("http", 415));
    setLocalError(null);
    setFiles(next);
  };
  const hasMessages = messages.length > 0;
  const showThinkingLevel = !!active && supportsThinkingLevel(active.providerId, active.model);

  const scrollToBottom = useCallback((smooth: boolean) => {
    const el = scroller.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth && !prefersReducedMotion() ? "smooth" : "auto" });
  }, []);

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    stick.current = near;
    setAtBottom(near);
  };

  useLayoutEffect(() => { scrollToBottom(false); }, [scrollToBottom]);
  useEffect(() => {
    const last = messages[messages.length - 1];
    if (stick.current || last?.role === "user") scrollToBottom(true);
  }, [messages, scrollToBottom]);

  // Auto-grow the textarea.
  useLayoutEffect(() => {
    const el = input.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 112)}px`;
  }, [draft]);

  const submit = async () => {
    const text = draft.trim();
    if ((!text && !files.length) || chatBusy) return;
    if (caps?.vision === false && files.some(f => f.type.startsWith("image/")))
      return setLocalError(new ApiError("http", 415, "این مدل تصویر نمی‌پذیرد. یک مدل Vision مثل GPT-4o mini را بررسی کنید."));
    if (browserMode && text.length > 5000) return setLocalError(new ApiError("http", 400, "حداکثر ۵۰۰۰ نویسه برای مرورگر."));
    try {
      s.resolveCreds(active); // validate before touching the transcript
    } catch (e) {
      setLocalError(e);
      return;
    }
    setLocalError(null);
    stick.current = true;
    const sent = await s.sendMessage(text, files, browserMode, thinkingLevel);
    if (sent) {
      setDraft("");
      setFiles([]);
      input.current?.blur();
      setComposerExpanded(false);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void submit();
    }
  };

  const suggestions = [t("chat.suggest.1"), t("chat.suggest.2")];

  return (
    <div className="relative flex flex-col" style={{ height: "calc(100dvh - var(--topbar-h))" }}>
      <div ref={scroller} onScroll={onScroll} className="scroll-y flex-1" role="log" aria-live="polite" aria-label={t("nav.chat")}>
        <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col px-4 py-5 sm:px-6">
          {hasMessages && (
            <div className="mb-3 flex justify-end">
              <button type="button" className="btn btn-quiet btn-sm" onClick={() => setConfirmNew(true)}>
                <Icon name="plus" size={16} /> {t("chat.new")}
              </button>
            </div>
          )}

          {!hasMessages ? (
            <motion.div
              className="m-auto flex w-full max-w-md flex-col items-center py-10 text-center"
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}
            >
              <Lottie kind="empty" size={84} tone="muted" />
              <h2 className="mt-3 text-[19px] font-semibold">{t("chat.empty.title")}</h2>
              <p className="mt-1.5 text-[14px]" style={{ color: "var(--fg-muted)" }}>{t("chat.empty.desc")}</p>
              {!active && (
                <a href={hrefFor("providers")} className="btn btn-primary mt-5">
                  <Icon name="plug" size={16} /> {t("chat.goProviders")}
                </a>
              )}
              <div className="mt-6 flex w-full flex-col gap-2">
                {suggestions.map((sug) => (
                  <button
                    key={sug}
                    type="button"
                    className="menu-item border text-[14px]"
                    style={{ borderColor: "var(--line)", minHeight: 48, justifyContent: "space-between" }}
                    onClick={() => { setDraft(sug); input.current?.focus(); }}
                  >
                    <span className="flex-1 text-start" dir="auto">{sug}</span>
                    <Icon name="arrowRight" size={16} directional style={{ color: "var(--fg-subtle)" }} />
                  </button>
                ))}
              </div>
            </motion.div>
          ) : (
            <div className="flex flex-col gap-6">
              <AnimatePresence initial={false}>
                {messages.map((m) => (
                  <motion.div
                    key={m.id}
                    className="cv-auto"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  >
                    {m.role === "user"
                      ? <UserMessage m={m} busy={chatBusy} onRetry={() => s.retryMessage(m.id)} />
                      : <AssistantMessage m={m} />}
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>

      <AnimatePresence>
        {hasMessages && !atBottom && (
          <motion.button
            type="button"
            className="btn btn-sm glass absolute start-1/2 z-10 -translate-x-1/2 rtl:translate-x-1/2"
            style={{ bottom: 150, borderColor: "var(--line-strong)" }}
            initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.15 }}
            onClick={() => { stick.current = true; scrollToBottom(true); }}
          >
            <Icon name="arrowDown" size={15} /> {t("chat.jump")}
          </motion.button>
        )}
      </AnimatePresence>

      <div className="px-3 pb-3 pt-1 sm:px-6" style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}>
        <div className="mx-auto w-full max-w-3xl">
          {!!files.length && (
            <div className="composer-attachments mb-2 flex flex-wrap gap-1.5 px-1" aria-label="Attached files">
              {files.map((file, i) => (
                <span key={file.name + i} className="chip max-w-full" title={file.name}>
                  <Icon name="file" size={13} />
                  <span className="max-w-[180px] truncate">{file.name}</span><small dir="ltr">{file.type || "file"} · {Math.ceil(file.size / 1024)} KB</small>
                  <button type="button" className="ms-1" aria-label={"Remove " + file.name} onClick={() => setFiles(files.filter((_, index) => index !== i))}>
                    <Icon name="close" size={12} />
                  </button>
                </span>
              ))}
            </div>
          )}
          {caps && <div className="hint mb-1 px-2" dir="ltr">{caps.label} {browserMode && " · Function calling required"}</div>}
          <form
            onDragOver={e => e.preventDefault()}
            onDrop={e => { e.preventDefault(); attach(Array.from(e.dataTransfer.files)); }}
            className={`composer glass ${composerExpanded ? "composer-expanded" : "composer-mini"}`}
            onFocusCapture={(e) => { if ((e.target as HTMLElement).id === "chat-input") setComposerExpanded(true); }}
            onClickCapture={(e) => { if (!(e.target as HTMLElement).closest("button")) setComposerExpanded(true); }}
            onSubmit={(e) => { e.preventDefault(); void submit(); }}
            style={{ borderRadius: "var(--radius-lg)" }}
          >
            <label htmlFor="chat-input" className="sr-only">{t("chat.placeholder")}</label>
            <textarea
              id="chat-input"
              ref={input}
              rows={1}
              dir="auto"
              value={draft}
              maxLength={MAX}
              placeholder={t("chat.placeholder")}
              onChange={(e) => { setDraft(e.target.value); if (localError) setLocalError(null); }}
              onKeyDown={onKeyDown}
              aria-invalid={!!localError}
              aria-describedby={localError ? "chat-err" : "chat-hint"}
            />
            <div className="composer-toolbar flex flex-wrap items-center justify-start gap-1.5 px-2 pb-2 pt-1">
              <ModelPicker />
              <div className="thinking-menu-anchor">
                <button type="button" className="btn btn-quiet btn-sm thinking-trigger" aria-haspopup="menu" aria-expanded={thinkingMenuOpen} onClick={() => showThinkingLevel && setThinkingMenuOpen((open) => !open)} disabled={chatBusy || !showThinkingLevel} title={showThinkingLevel ? "Thinking level" : "این مدل از تنظیم سطح تفکر پشتیبانی نمی‌کند"}>
                  <Icon name="settings" size={15} /> Think: {showThinkingLevel ? (thinkingLevel === "normal" ? "Normal" : thinkingLevel === "low" ? "Low" : "High") : "—"} <Icon name="chevronDown" size={13} />
                </button>
                {showThinkingLevel && thinkingMenuOpen && (
                  <div className="thinking-menu" role="menu" aria-label="Thinking level">
                    {(["low", "normal", "high"] as ThinkingLevel[]).map((level) => (
                      <button key={level} type="button" role="menuitemradio" aria-checked={thinkingLevel === level} className={thinkingLevel === level ? "thinking-menu-option is-active" : "thinking-menu-option"} onClick={() => { setThinkingLevel(level); setThinkingMenuOpen(false); }} disabled={chatBusy}>
                        {level === "normal" ? "Normal" : level === "low" ? "Low" : "High"}
                        {thinkingLevel === level && <Icon name="check" size={14} />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <input ref={fileInput} type="file" multiple className="sr-only" onChange={(e) => { const picked = Array.from(e.target.files || []); attach(picked); e.target.value = ""; }} />
              <button type="button" className="btn btn-quiet btn-sm btn-icon" onClick={() => fileInput.current?.click()} aria-label="Attach files" title="Attach files" disabled={chatBusy || browserMode}><Icon name="file" size={17} /></button>
              <button type="button" className={browserMode ? "btn btn-primary btn-sm" : "btn btn-quiet btn-sm"} onClick={() => setBrowserMode(v => !v)} aria-pressed={browserMode} title="Toggle browser task mode" disabled={chatBusy || !!files.length || !active}><Icon name="globe" size={15} /> Browser {browserMode ? "On" : "Off"}</button>
              {composerExpanded && <button type="button" className="btn btn-quiet btn-icon btn-sm" aria-label="Collapse message bar" title="Collapse message bar" onClick={(e) => { e.stopPropagation(); setComposerExpanded(false); }}><Icon name="chevronDown" size={15} /></button>}
              {draft.length > MAX - 2000 && <span className="num text-[12px]" style={{ color: draft.length >= MAX ? "var(--danger)" : "var(--fg-subtle)" }}>{n(draft.length)}/{n(MAX)}</span>}
              {chatBusy ? <button type="button" className="btn btn-icon" style={{ borderColor: "var(--line-strong)" }} onClick={s.stopChat} aria-label={t("common.stop")} title={t("common.stop")}><Icon name="stop" size={16} fill="currentColor" /></button> : <button type="submit" className="btn btn-primary btn-icon" disabled={!draft.trim() && !files.length} aria-label={t("chat.send")} title={t("chat.send")}><Icon name="send" size={18} directional={false} /></button>}
            </div>
          </form>
          <div className="mt-2 min-h-[20px] px-1">
            {localError ? (
              <div id="chat-err">
                <FieldError id="chat-err-msg">
                  {describeError(localError, t)}{" "}
                  <a href={hrefFor("providers")}>{t("chat.goProviders")}</a>
                </FieldError>
              </div>
            ) : (
              <p id="chat-hint" className="hint text-center">
                <span className="hidden sm:inline">{t("chat.hint")} · </span>{t("chat.disclaimer")}
              </p>
            )}
          </div>
        </div>
      </div>

      <Dialog
        open={confirmNew}
        onClose={() => setConfirmNew(false)}
        title={t("chat.confirm.title")}
        description={t("chat.confirm.body")}
        actions={
          <>
            <button type="button" className="btn" onClick={() => setConfirmNew(false)}>{t("common.cancel")}</button>
            <button type="button" data-autofocus className="btn btn-primary" onClick={() => { s.newChat(); setFiles([]); setConfirmNew(false); setDraft(""); }}>
              {t("chat.new")}
            </button>
          </>
        }
      />
    </div>
  );
}
