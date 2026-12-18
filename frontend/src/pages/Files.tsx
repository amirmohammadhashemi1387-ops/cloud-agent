import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useI18n } from "@/i18n";
import { Lottie } from "@/anim/Lottie";
import { useStaggerReveal } from "@/anim/anime";
import { Icon } from "@/components/Icon";
import { FieldError, Page, PageHeader } from "@/components/ui";
import { ApiError, describeError, editFile } from "@/lib/api";
import { providerLabel } from "@/lib/label";
import { FILE_EXTENSIONS, MAX_FILE_BYTES } from "@/lib/providers";
import { hrefFor } from "@/lib/route";
import { useDraft, usePersisted, useSession } from "@/store/session";

type Outcome = { ok: true; filename: string; blob: Blob } | { ok: false; error: unknown };

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

const extOf = (name: string) => (name.lastIndexOf(".") >= 0 ? name.slice(name.lastIndexOf(".")).toLowerCase() : "");

export default function Files() {
  const { t, n } = useI18n();
  const s = useSession();
  const uid = useId();
  const root = useStaggerReveal<HTMLDivElement>();
  const [file, setFile] = usePersisted<File | null>("files.file", null);
  const [instruction, setInstruction] = useDraft("files.instruction");
  const [outcome, setOutcome] = usePersisted<Outcome | null>("files.outcome", null);
  const [running, setRunning] = useState(false);
  const [drag, setDrag] = useState(false);
  const [errors, setErrors] = useState<{ file?: string; instruction?: string; model?: unknown }>({});
  const ctrl = useRef<AbortController | null>(null);
  const active = s.state.active;

  useEffect(() => () => ctrl.current?.abort(), []);

  const pick = (f: File | null | undefined) => {
    if (!f) return;
    setOutcome(null);
    if (!FILE_EXTENSIONS.includes(extOf(f.name))) { setFile(null); setErrors((x) => ({ ...x, file: t("files.err.type") })); return; }
    if (f.size > MAX_FILE_BYTES) { setFile(null); setErrors((x) => ({ ...x, file: t("files.err.size") })); return; }
    setErrors((x) => ({ ...x, file: undefined }));
    setFile(f);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (running) return;
    const next: typeof errors = {};
    if (!file) next.file = t("files.err.file");
    if (!instruction.trim()) next.instruction = t("files.err.instruction");
    let creds;
    try { creds = s.resolveCreds(active); } catch (err) { next.model = err; }
    setErrors(next);
    if (next.file || next.instruction || next.model || !creds || !file) return;

    const c = new AbortController();
    ctrl.current = c;
    setRunning(true);
    setOutcome(null);
    try {
      const { blob, filename } = await editFile(creds, file, instruction.trim(), { signal: c.signal });
      download(blob, filename);
      setOutcome({ ok: true, filename, blob });
    } catch (err) {
      if (!(err instanceof ApiError && err.kind === "aborted")) setOutcome({ ok: false, error: err });
    } finally {
      setRunning(false);
      if (ctrl.current === c) ctrl.current = null;
    }
  };

  return (
    <Page>
      <div ref={root}>
        <PageHeader title={t("files.title")} subtitle={t("files.subtitle")} />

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
            <span className="label" id={`${uid}-fl`}>{t("files.file")}</span>
            <label
              htmlFor={`${uid}-file`}
              className="flex cursor-pointer flex-col items-center gap-1.5 rounded-[var(--radius)] border border-dashed px-4 py-7 text-center transition-colors focus-within:outline-2 focus-within:outline-offset-2"
              style={{
                borderColor: errors.file ? "var(--danger)" : drag ? "var(--accent)" : "var(--line-strong)",
                background: drag ? "var(--accent-soft)" : "transparent",
                outlineColor: "var(--ring)",
              }}
              onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0]); }}
            >
              <Icon name="upload" size={22} style={{ color: "var(--accent-text)" }} />
              <span className="text-[14.5px] font-medium">{t("files.drop")}</span>
              <span className="hint">{t("files.formats")}</span>
              <input
                id={`${uid}-file`} type="file" className="sr-only"
                accept={FILE_EXTENSIONS.join(",")}
                aria-describedby={errors.file ? `${uid}-fe` : undefined}
                onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }}
              />
            </label>
            <FieldError id={`${uid}-fe`}>{errors.file}</FieldError>
            {file ? (
              <div className="flex items-center gap-3 rounded-[var(--radius-sm)] border px-3 py-2" style={{ borderColor: "var(--line)" }}>
                <Icon name="file" size={18} style={{ color: "var(--fg-muted)" }} />
                <span className="min-w-0 flex-1 truncate text-[14px] ltr-text" title={file.name}>{file.name}</span>
                <span className="num text-[12.5px]" style={{ color: "var(--fg-subtle)" }}>{n(Math.round((file.size / 1024 / 1024) * 100) / 100)} MB</span>
                <button type="button" className="btn btn-quiet btn-sm btn-icon" aria-label={t("files.remove")} onClick={() => { setFile(null); setOutcome(null); }}>
                  <Icon name="close" size={16} />
                </button>
              </div>
            ) : (
              <p className="hint">{t("files.none")}</p>
            )}
          </div>

          <div className="field">
            <label className="label" htmlFor={`${uid}-ins`}>{t("files.instruction")}</label>
            <textarea
              id={`${uid}-ins`} className="input" rows={4} maxLength={5000} dir="auto"
              placeholder={t("files.instructionPh")} value={instruction}
              aria-invalid={!!errors.instruction} aria-describedby={errors.instruction ? `${uid}-ie` : undefined}
              onChange={(e) => { setInstruction(e.target.value); setErrors((x) => ({ ...x, instruction: undefined })); }}
            />
            <FieldError id={`${uid}-ie`}>{errors.instruction}</FieldError>
          </div>

          {!!errors.model && (
            <FieldError id={`${uid}-me`}>
              {describeError(errors.model, t)} <a href={hrefFor("providers")}>{t("chat.goProviders")}</a>
            </FieldError>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" className="btn btn-primary" disabled={running}>
              <Icon name="sparkle" size={16} /> {running ? t("files.running") : t("files.run")}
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
          <Icon name="info" size={18} style={{ marginTop: 2, color: "var(--accent-text)" }} />
          <p>{t("files.note")}</p>
        </div>

        <div aria-live="polite" className="mt-6">
          <AnimatePresence mode="wait">
            {outcome && (
              <motion.section
                key={outcome.ok ? "ok" : "err"}
                className="panel flex items-start gap-3 p-4 sm:p-5"
                style={!outcome.ok ? { borderColor: "color-mix(in srgb, var(--danger) 45%, transparent)" } : undefined}
                initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
              >
                <Lottie kind={outcome.ok ? "success" : "error"} tone={outcome.ok ? "ok" : "bad"} size={40} />
                <div className="min-w-0 flex-1">
                  <h2 className="text-[16px] font-semibold">{outcome.ok ? t("files.doneTitle") : t("status.failed")}</h2>
                  {outcome.ok ? (
                    <>
                      <p className="mt-1 text-[14px]" style={{ color: "var(--fg-muted)" }}>{t("files.doneBody", { name: outcome.filename })}</p>
                      <button type="button" className="btn btn-sm mt-3" onClick={() => download(outcome.blob, outcome.filename)}>
                        <Icon name="download" size={16} /> {t("files.again")}
                      </button>
                    </>
                  ) : (
                    <p role="alert" className="mt-1 text-[14px]">{describeError(outcome.error, t)}</p>
                  )}
                </div>
              </motion.section>
            )}
          </AnimatePresence>
        </div>
      </div>
    </Page>
  );
}
