import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useI18n } from "@/i18n";
import { Lottie } from "@/anim/Lottie";
import { useStaggerReveal } from "@/anim/anime";
import { CopyButton } from "@/components/CopyButton";
import { Icon } from "@/components/Icon";
import { Markdown } from "@/components/Markdown";
import { FieldError, Page, PageHeader } from "@/components/ui";
import { ApiError, describeError, runBrowserTask, type BrowserResult } from "@/lib/api";
import { providerLabel } from "@/lib/label";
import { hrefFor } from "@/lib/route";
import { useDraft, usePersisted, useSession } from "@/store/session";

type Outcome = { ok: true; data: BrowserResult } | { ok: false; error: unknown };

function validUrl(v: string): boolean {
  try { const u = new URL(v); return u.protocol === "http:" || u.protocol === "https:"; } catch { return false; }
}

export default function Browser() {
  const { t } = useI18n();
  const s = useSession();
  const uid = useId();
  const root = useStaggerReveal<HTMLDivElement>();
  const [url, setUrl] = useDraft("browser.url");
  const [task, setTask] = useDraft("browser.task");
  const [outcome, setOutcome] = usePersisted<Outcome | null>("browser.outcome", null);
  const [running, setRunning] = useState(false);
  const [errors, setErrors] = useState<{ url?: string; task?: string; model?: unknown }>({});
  const ctrl = useRef<AbortController | null>(null);
  const active = s.state.active;

  useEffect(() => () => ctrl.current?.abort(), []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (running) return;
    const next: typeof errors = {};
    const trimmedUrl = url.trim();
    if (trimmedUrl && !validUrl(trimmedUrl)) next.url = t("browser.err.url");
    if (!task.trim()) next.task = t("browser.err.task");
    let creds;
    try { creds = s.resolveCreds(active); } catch (err) { next.model = err; }
    setErrors(next);
    if (next.url || next.task || next.model || !creds) return;

    const c = new AbortController();
    ctrl.current = c;
    setRunning(true);
    setOutcome(null);
    try {
      const data = await runBrowserTask(creds, task.trim(), trimmedUrl || null, "normal", { signal: c.signal });
      setOutcome({ ok: true, data });
    } catch (err) {
      if (!(err instanceof ApiError && err.kind === "aborted")) setOutcome({ ok: false, error: err });
    } finally {
      setRunning(false);
      if (ctrl.current === c) ctrl.current = null;
    }
  };

  const data = outcome?.ok ? outcome.data : null;

  return (
    <Page>
      <div ref={root}>
        <PageHeader title={t("browser.title")} subtitle={t("browser.subtitle")} />

        <form className="panel grid gap-4 p-4 sm:p-5" onSubmit={submit} noValidate data-reveal aria-busy={running}>
          <div className="flex flex-wrap items-center gap-2 text-[13px]" style={{ color: "var(--fg-muted)" }}>
            <span>{t("browser.using")}</span>
            {active ? (
              <span className="chip mono ltr-text">{providerLabel(active.providerId, t)} · {active.model}</span>
            ) : (
              <a href={hrefFor("providers")}>{t("chat.goProviders")}</a>
            )}
          </div>

          <div className="field">
            <label className="label" htmlFor={`${uid}-url`}>{t("browser.url")}<small>({t("common.optional")})</small></label>
            <input
              id={`${uid}-url`} className="input mono" dir="ltr" type="url" inputMode="url" autoComplete="off" spellCheck={false}
              placeholder="https://example.com" value={url}
              aria-invalid={!!errors.url} aria-describedby={errors.url ? `${uid}-url-e` : undefined}
              onChange={(e) => { setUrl(e.target.value); setErrors((x) => ({ ...x, url: undefined })); }}
            />
            <FieldError id={`${uid}-url-e`}>{errors.url}</FieldError>
          </div>

          <div className="field">
            <label className="label" htmlFor={`${uid}-task`}>{t("browser.task")}</label>
            <textarea
              id={`${uid}-task`} className="input" rows={4} maxLength={5000} dir="auto"
              placeholder={t("browser.taskPh")} value={task}
              aria-invalid={!!errors.task} aria-describedby={errors.task ? `${uid}-task-e` : undefined}
              onChange={(e) => { setTask(e.target.value); setErrors((x) => ({ ...x, task: undefined })); }}
            />
            <FieldError id={`${uid}-task-e`}>{errors.task}</FieldError>
          </div>

          {!!errors.model && (
            <FieldError id={`${uid}-model-e`}>
              {describeError(errors.model, t)} <a href={hrefFor("providers")}>{t("chat.goProviders")}</a>
            </FieldError>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" className="btn btn-primary" disabled={running}>
              <Icon name="globe" size={16} /> {running ? t("browser.running") : t("browser.run")}
            </button>
            {running && (
              <>
                <button type="button" className="btn" onClick={() => ctrl.current?.abort()}>
                  <Icon name="stop" size={14} fill="currentColor" /> {t("common.stop")}
                </button>
                <Lottie kind="agent" size={34} />
              </>
            )}
          </div>
        </form>

        <div className="mt-5 flex items-start gap-3 rounded-[var(--radius)] border p-4 text-[13.5px]" style={{ borderColor: "var(--line)", color: "var(--fg-muted)" }} data-reveal>
          <Icon name="shield" size={18} style={{ marginTop: 2, color: "var(--accent-text)" }} />
          <div>
            <p className="font-semibold" style={{ color: "var(--fg)" }}>{t("browser.limitsTitle")}</p>
            <p className="mt-1">{t("browser.limits")}</p>
          </div>
        </div>

        <div aria-live="polite" className="mt-6">
          <AnimatePresence mode="wait">
            {outcome && (
              <motion.section
                key={outcome.ok ? "ok" : "err"}
                className="panel p-4 sm:p-5"
                style={!outcome.ok ? { borderColor: "color-mix(in srgb, var(--danger) 45%, transparent)" } : undefined}
                initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
              >
                <div className="mb-3 flex items-center gap-3">
                  <Lottie kind={outcome.ok ? "success" : "error"} tone={outcome.ok ? "ok" : "bad"} size={34} />
                  <h2 className="flex-1 text-[16px] font-semibold">{outcome.ok ? t("browser.result") : t("status.failed")}</h2>
                  {data?.reply && <CopyButton text={data.reply} label={t("chat.copyReply")} showLabel />}
                </div>
                {!outcome.ok && <p role="alert" className="text-[14px]">{describeError(outcome.error, t)}</p>}
                {data && (
                  <div className="grid gap-4">
                    <Markdown>{data.reply || "…"}</Markdown>
                    {(data.page_title || data.current_url) && (
                      <dl className="m-0 grid gap-2 border-t pt-3 text-[13.5px]" style={{ borderColor: "var(--line)" }}>
                        {data.page_title && (
                          <div className="flex flex-wrap gap-x-3"><dt style={{ color: "var(--fg-subtle)" }}>{t("browser.pageTitle")}</dt><dd className="m-0" dir="auto">{data.page_title}</dd></div>
                        )}
                        {data.current_url && (
                          <div className="flex flex-wrap gap-x-3"><dt style={{ color: "var(--fg-subtle)" }}>{t("browser.currentUrl")}</dt>
                            <dd className="m-0 min-w-0 break-all ltr-text">
                              {validUrl(data.current_url) ? <a href={data.current_url} target="_blank" rel="noopener noreferrer nofollow">{data.current_url}</a> : data.current_url}
                            </dd></div>
                        )}
                      </dl>
                    )}
                    {!!data.actions?.length && (
                      <div className="border-t pt-3" style={{ borderColor: "var(--line)" }}>
                        <h3 className="mb-2 text-[13px] font-semibold" style={{ color: "var(--fg-subtle)" }}>{t("browser.steps")}</h3>
                        <ol className="m-0 grid gap-1.5 ps-5 text-[13.5px]">
                          {data.actions.map((a, i) => <li key={i} dir="auto">{a}</li>)}
                        </ol>
                      </div>
                    )}
                    {data.note && <p className="hint" dir="auto">{data.note}</p>}
                  </div>
                )}
              </motion.section>
            )}
          </AnimatePresence>
          {!outcome && !running && (
            <p className="text-center text-[13.5px]" style={{ color: "var(--fg-subtle)" }}>{t("browser.empty")}</p>
          )}
        </div>
      </div>
    </Page>
  );
}
