import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useI18n } from "@/i18n";
import { Lottie } from "@/anim/Lottie";
import { useProgressBar, useStaggerReveal } from "@/anim/anime";
import { Icon } from "@/components/Icon";
import { FieldError, Page, PageHeader, Spinner } from "@/components/ui";
import { KeyError, describeError } from "@/lib/api";
import { providerLabel } from "@/lib/label";
import { PROVIDERS, isChatCompatibleModel, providerById, type ProviderId } from "@/lib/providers";
import { useSession, type DetectResult } from "@/store/session";

const PAGE = 50;

function TestProgress({ done, total, label }: { done: number; total: number; label: string }) {
  const ref = useProgressBar(total ? done / total : 0);
  return (
    <div className="flex items-center gap-3">
      <Lottie kind="agent" size={28} />
      <div className="min-w-0 flex-1">
        <div className="num mb-1 text-[12.5px]" style={{ color: "var(--fg-muted)" }}>{label}</div>
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label={label}>
          <i ref={ref as React.RefObject<HTMLElement>} />
        </div>
      </div>
    </div>
  );
}

export default function Providers() {
  const { t, n } = useI18n();
  const s = useSession();
  const { state } = s;
  const pid = state.selectedProvider;
  const slot = state.providers[pid];
  const preset = providerById(pid);
  const root = useStaggerReveal<HTMLDivElement>();

  const uid = useId();
  const keyId = `${uid}-key`;
  const urlId = `${uid}-url`;
  const filterId = `${uid}-filter`;
  const manualId = `${uid}-manual`;

  const [showKey, setShowKey] = useState(false);
  const [filter, setFilter] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const [manual, setManual] = useState("");
  const [manualError, setManualError] = useState<string | null>(null);
  const [detect, setDetect] = useState<{ forProvider: ProviderId; result: DetectResult; name?: string } | null>(null);
  const [providerMenuOpen, setProviderMenuOpen] = useState(false);
  const providerMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!providerMenuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!providerMenuRef.current?.contains(event.target as Node)) setProviderMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setProviderMenuOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [providerMenuOpen]);

  // Per-provider view state resets when switching providers.
  useEffect(() => {
    setFilter("");
    setLimit(PAGE);
    setManual(state.active?.providerId === pid ? state.active.model : preset.model);
    setManualError(null);
    setShowKey(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pid]);

  const testing = !!slot.progress;
  const results = slot.results;
  const okCount = slot.models.filter((m) => results[m]?.state === "ok").length;
  const testedCount = slot.models.filter((m) => results[m] && results[m].state !== "testing").length;

  const chatModels = useMemo(() => slot.models.filter(isChatCompatibleModel), [slot.models]);
  const specializedCount = slot.models.length - chatModels.length;
  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return q ? chatModels.filter((m) => m.toLowerCase().includes(q)) : chatModels;
  }, [chatModels, filter]);
  const visible = filtered.slice(0, limit);

  const loadErr = slot.loadError;
  const keyErr = loadErr instanceof KeyError && loadErr.key === "prov.err.key" ? loadErr : null;
  const baseErr = loadErr instanceof KeyError && loadErr.key !== "prov.err.key" ? loadErr : null;
  const actionErr = loadErr && !keyErr && !baseErr ? loadErr : null;

  const healthyCount = (id: ProviderId) => Object.values(state.providers[id].results).filter((r) => r.state === "ok").length;

  const onDetect = async () => {
    const r = s.detectKey(pid);
    if (r.kind === "empty") { void s.loadModels(pid); return; } // surfaces the "enter a key" field error
    if (r.kind === "none") { setDetect({ forProvider: pid, result: r }); return; }
    const found = r.provider!;
    setDetect({ forProvider: found, result: r, name: providerLabel(found, t) });
    await s.loadModels(found);
  };

  const useManual = (andTest: boolean) => {
    const model = manual.trim();
    if (!model) { setManualError(t("prov.err.model")); return; }
    setManualError(null);
    s.setActive(pid, model);
    if (andTest) void s.testModels(pid, [model]);
  };

  return (
    <Page wide>
      <div ref={root}>
        <PageHeader title={t("prov.title")} subtitle={t("prov.subtitle")} />

        <div className="grid gap-6 lg:grid-cols-[230px_minmax(0,1fr)]">
          {/* Responsive provider switcher */}
          <div data-reveal className="provider-select-wrap min-w-0">
            <div className="provider-select-mobile lg:hidden" ref={providerMenuRef}>
              <div className="label mb-2">{t("prov.select")}</div>
              <button
                type="button"
                className="provider-select-trigger"
                aria-haspopup="listbox"
                aria-expanded={providerMenuOpen}
                aria-controls={`${uid}-provider-menu`}
                onClick={() => setProviderMenuOpen((open) => !open)}
              >
                <span className="provider-mark provider-select-mark">{providerLabel(pid, t).slice(0, 2).toUpperCase()}</span>
                <span className="min-w-0 flex-1 text-start">
                  <span className="block truncate text-[14px] font-semibold">{providerLabel(pid, t)}</span>
                  <span className="mt-0.5 block text-[11px]" style={{ color: "var(--fg-subtle)" }}>
                    {slot.apiKey.trim() ? (healthyCount(pid) ? t("prov.summary", { ok: n(healthyCount(pid)), total: n(slot.models.length) }) : t("prov.keySet")) : t("prov.keyMissing")}
                  </span>
                </span>
                <span className="dot" data-tone={healthyCount(pid) ? "ok" : undefined} style={slot.apiKey.trim() && !healthyCount(pid) ? { background: "var(--warn)" } : undefined} />
                <Icon name="chevronDown" size={17} className={providerMenuOpen ? "provider-select-chevron is-open" : "provider-select-chevron"} />
              </button>
              <AnimatePresence>
                {providerMenuOpen && (
                  <motion.div
                    id={`${uid}-provider-menu`}
                    className="provider-select-menu"
                    role="listbox"
                    aria-label={t("prov.services")}
                    initial={{ opacity: 0, y: -6, scale: 0.985 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.985 }}
                    transition={{ duration: 0.16, ease: [0.2, 0.8, 0.2, 1] }}
                  >
                    {PROVIDERS.map((p) => {
                      const sl = state.providers[p.id];
                      const current = p.id === pid;
                      const healthy = healthyCount(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          role="option"
                          aria-selected={current}
                          className={current ? "provider-select-option is-active" : "provider-select-option"}
                          onClick={() => { s.selectProvider(p.id); setProviderMenuOpen(false); }}
                        >
                          <span className="provider-mark">{providerLabel(p.id, t).slice(0, 2).toUpperCase()}</span>
                          <span className="min-w-0 flex-1 text-start">
                            <span className="block truncate text-[13px] font-semibold">{providerLabel(p.id, t)}</span>
                            <span className="mt-0.5 block text-[11px]" style={{ color: "var(--fg-subtle)" }}>
                              {sl.apiKey.trim() ? (healthy ? t("prov.summary", { ok: n(healthy), total: n(sl.models.length) }) : t("prov.keySet")) : t("prov.keyMissing")}
                            </span>
                          </span>
                          <span className="dot" data-tone={healthy ? "ok" : undefined} style={sl.apiKey.trim() && !healthy ? { background: "var(--warn)" } : undefined} />
                          {current && <Icon name="check" size={17} className="provider-select-check" />}
                        </button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <nav className="provider-switcher-desktop hidden lg:block" aria-label={t("prov.services")}>
              <div className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-[.12em]" style={{ color: "var(--fg-subtle)" }}>
                {t("prov.services")}
              </div>
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {PROVIDERS.map((p) => {
                  const sl = state.providers[p.id];
                  const current = p.id === pid;
                  const healthy = healthyCount(p.id);
                  return (
                    <li key={p.id}>
                      <button
                        type="button"
                        className={current ? "provider-switcher-item is-active" : "provider-switcher-item"}
                        aria-current={current ? "true" : undefined}
                        onClick={() => s.selectProvider(p.id)}
                      >
                        <span className="provider-mark">{providerLabel(p.id, t).slice(0, 2).toUpperCase()}</span>
                        <span className="min-w-0 flex-1 text-start">
                          <span className="block truncate text-[13px] font-semibold">{providerLabel(p.id, t)}</span>
                          <span className="mt-0.5 block text-[11px]" style={{ color: "var(--fg-subtle)" }}>
                            {sl.apiKey.trim() ? (healthy ? t("prov.summary", { ok: n(healthy), total: n(sl.models.length) }) : t("prov.keySet")) : t("prov.keyMissing")}
                          </span>
                        </span>
                        <span className="dot" data-tone={healthy ? "ok" : undefined} style={sl.apiKey.trim() && !healthy ? { background: "var(--warn)" } : undefined} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </div>

          <div className="flex min-w-0 flex-col gap-6">
            {/* Connection */}
            <section className="panel p-4 sm:p-5" data-reveal aria-labelledby={`${uid}-h`}>
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 id={`${uid}-h`} className="text-[17px] font-semibold">{providerLabel(pid, t)}</h2>
                <span className="chip" data-tone={slot.apiKey.trim() ? "ok" : undefined}>
                  <Icon name="key" size={13} /> {slot.apiKey.trim() ? t("prov.keySet") : t("prov.keyMissing")}
                </span>
              </div>

              <div className="grid gap-4">
                <AnimatePresence initial={false}>
                  {pid === "custom" && (
                    <motion.div
                      key="custom-base-url"
                      className="field"
                      initial={{ opacity: 0, height: 0, y: -6 }}
                      animate={{ opacity: 1, height: "auto", y: 0 }}
                      exit={{ opacity: 0, height: 0, y: -6 }}
                      transition={{ duration: 0.18 }}
                      style={{ overflow: "hidden" }}
                    >
                      <label className="label" htmlFor={urlId}>{t("prov.baseUrl")}</label>
                      <input
                        id={urlId} className="input mono" dir="ltr" type="url" inputMode="url" autoComplete="off" spellCheck={false}
                        placeholder="https://api.example.com/v1"
                        value={slot.baseUrl}
                        aria-invalid={!!baseErr}
                        aria-describedby={baseErr ? `${urlId}-e` : undefined}
                        onChange={(e) => s.setBaseUrl(pid, e.target.value)}
                      />
                      <FieldError id={`${urlId}-e`}>{baseErr && describeError(baseErr, t)}</FieldError>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="field">
                  <label className="label" htmlFor={keyId}>{t("prov.apiKey")}</label>
                  <div className="flex gap-2">
                    <div className="relative min-w-0 flex-1">
                      <input
                        id={keyId} className="input mono pe-11" dir="ltr" autoComplete="off" spellCheck={false} autoCapitalize="off"
                        data-lpignore="true" data-1p-ignore="true"
                        type={showKey ? "text" : "password"}
                        placeholder={t("prov.apiKeyPh")}
                        value={slot.apiKey}
                        aria-invalid={!!keyErr}
                        aria-describedby={`${keyId}-n${keyErr ? ` ${keyId}-e` : ""}`}
                        onChange={(e) => s.setApiKey(pid, e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn btn-quiet btn-icon btn-sm absolute end-1 top-1/2 -translate-y-1/2"
                        aria-label={showKey ? t("common.hide") : t("common.show")}
                        aria-pressed={showKey}
                        onClick={() => setShowKey((v) => !v)}
                      >
                        <Icon name={showKey ? "eyeOff" : "eye"} size={17} />
                      </button>
                    </div>
                    <button type="button" className="btn" onClick={() => void onDetect()} disabled={slot.loading}>
                      <Icon name="sparkle" size={16} />
                      <span className="hidden sm:inline">{t("prov.detect")}</span>
                      <span className="sr-only sm:hidden">{t("prov.detect")}</span>
                    </button>
                  </div>
                  <FieldError id={`${keyId}-e`}>{keyErr && describeError(keyErr, t)}</FieldError>
                  <p id={`${keyId}-n`} className="hint flex items-start gap-1.5">
                    <Icon name="shield" size={14} style={{ marginTop: 2 }} /> <span>{t("prov.keyNote")}</span>
                  </p>
                  <p className="hint" role="status" aria-live="polite" style={{ color: detect?.forProvider === pid && detect.result.kind === "none" ? "var(--warn)" : undefined }}>
                    {detect && detect.forProvider === pid && detect.result.kind === "none" && t("prov.detectNone")}
                    {detect && detect.forProvider === pid && detect.result.kind === "moved" && t("prov.detectMoved", { name: detect.name ?? "" })}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" className="btn btn-primary" onClick={() => void s.loadModels(pid)} disabled={slot.loading || testing}>
                    {slot.loading ? <Spinner /> : <Icon name="download" size={16} />}
                    {t("prov.load")}
                  </button>
                  {testing ? (
                    <button type="button" className="btn" onClick={() => s.stopTests(pid)}>
                      <Icon name="stop" size={14} fill="currentColor" /> {t("common.stop")}
                    </button>
                  ) : (
                    <button type="button" className="btn" onClick={() => void s.testModels(pid, chatModels)} disabled={!slot.models.length || slot.loading}>
                      <Icon name="bolt" size={16} /> {t("prov.testAll")}
                    </button>
                  )}
                  <span role="status" aria-live="polite" className="hint">
                    {!slot.loading && !loadErr && slot.loadedAt && slot.models.length > 0 && t("prov.loaded", { n: n(slot.models.length) })}
                    {!slot.loading && !loadErr && slot.loadedAt && slot.models.length === 0 && t("prov.noModels")}
                  </span>
                </div>
                <FieldError id={`${uid}-ae`}>{actionErr && describeError(actionErr, t)}</FieldError>

                <div className="hairline-top pt-4">
                  <div className="field">
                    <label className="label" htmlFor={manualId}>{t("prov.manual")}</label>
                    <div className="flex flex-wrap gap-2">
                      <input
                        id={manualId} className="input mono min-w-0 flex-1 basis-48" dir="ltr" autoComplete="off" spellCheck={false}
                        placeholder={t("prov.manualPh")}
                        value={manual}
                        aria-invalid={!!manualError}
                        aria-describedby={manualError ? `${manualId}-e` : undefined}
                        onChange={(e) => { setManual(e.target.value); setManualError(null); }}
                        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); useManual(false); } }}
                      />
                      <button type="button" className="btn" onClick={() => useManual(false)}>{t("prov.manualUse")}</button>
                      <button type="button" className="btn" onClick={() => useManual(true)} disabled={testing || !slot.apiKey.trim()}>
                        <Icon name="bolt" size={16} /> {t("prov.test")}
                      </button>
                    </div>
                    <FieldError id={`${manualId}-e`}>{manualError}</FieldError>
                  </div>
                </div>
              </div>
            </section>

            {/* Models + lab results */}
            <section className="panel overflow-hidden" data-reveal aria-labelledby={`${uid}-mh`}>
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 pb-3 sm:px-5">
                <div className="flex items-center gap-3">
                  <h2 id={`${uid}-mh`} className="text-[15px] font-semibold">{t("prov.models")}</h2>
                  {specializedCount > 0 && <span className="hint">{specializedCount} specialized model(s) hidden from chat tests</span>}\n                  {specializedCount > 0 && <span className="hint">{specializedCount} specialized model(s) hidden from chat tests</span>}
                  {testedCount > 0 && !testing && (
                    <span className="chip" data-tone={okCount ? "ok" : "bad"} role="status">
                      {t("prov.summary", { ok: n(okCount), total: n(slot.models.length) })}
                    </span>
                  )}
                </div>
                {slot.models.length > 8 && (
                  <div className="relative w-full sm:w-64">
                    <label className="sr-only" htmlFor={filterId}>{t("prov.filter")}</label>
                    <Icon name="search" size={16} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2" style={{ color: "var(--fg-subtle)" }} />
                    <input
                      id={filterId} type="search" className="input ps-9" style={{ minHeight: 38 }} dir="ltr" autoComplete="off"
                      placeholder={t("prov.filter")} value={filter}
                      onChange={(e) => { setFilter(e.target.value); setLimit(PAGE); }}
                    />
                  </div>
                )}
              </div>

              {testing && slot.progress && (
                <div className="px-4 pb-3 sm:px-5">
                  <TestProgress done={slot.progress.done} total={slot.progress.total} label={t("prov.testProgress", { done: n(slot.progress.done), total: n(slot.progress.total) })} />
                </div>
              )}

              {slot.loading && slot.models.length === 0 ? (
                <div className="flex flex-col items-center gap-2 px-4 py-10 text-[14px]" style={{ color: "var(--fg-muted)" }}>
                  <Lottie kind="spinner" size={40} />
                  <span>{t("common.loading")}</span>
                </div>
              ) : slot.models.length === 0 ? (
                <div className="flex flex-col items-center px-4 py-10 text-center">
                  <Lottie kind="empty" size={64} tone="muted" />
                  <p className="mt-2 text-[15px] font-semibold">{t("prov.emptyTitle")}</p>
                  <p className="mt-1 text-[13.5px]" style={{ color: "var(--fg-muted)" }}>{t("prov.emptyDesc")}</p>
                </div>
              ) : (
                <>
                  <ul className="hairline-top m-0 list-none p-0">
                    {visible.map((model) => {
                      const r = results[model];
                      const inUse = state.active?.providerId === pid && state.active.model === model;
                      return (
                        <li key={model} className="row" style={{ alignItems: "flex-start", paddingBlock: 10 }}>
                          <span className="mt-[7px]" aria-hidden="true">
                            {r?.state === "testing" ? <Spinner size={12} /> : <span className="dot" data-tone={r?.state === "ok" ? "ok" : r?.state === "fail" ? "bad" : undefined} />}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="mono ltr-text break-all text-[13.5px]">{model}</div>
                            <div className="text-[12px]" style={{ color: r?.state === "fail" ? "var(--danger)" : r?.state === "ok" ? "var(--ok)" : "var(--fg-subtle)" }}>
                              {r?.state === "ok" && t("status.healthy")}
                              {r?.state === "testing" && t("status.testing")}
                              {r?.state === "fail" && `${t("status.failed")} · ${describeError(r.error, t)}`}
                              {!r && (isChatCompatibleModel(model) ? t("status.untested") : "Specialized endpoint · not a chat model")}
                            </div>
                          </div>
                          <div className="flex flex-none items-center gap-1.5">
                            <button
                              type="button" className="btn btn-sm btn-quiet btn-icon"
                              aria-label={`${t("prov.test")}: ${model}`} title={t("prov.test")}
                              disabled={testing || !slot.apiKey.trim() || !isChatCompatibleModel(model)}
                              onClick={() => void s.testModels(pid, [model])}
                            >
                              <Icon name="bolt" size={16} />
                            </button>
                            <button
                              type="button" className="btn btn-sm"
                              aria-pressed={inUse}
                              disabled={!isChatCompatibleModel(model)}
                              aria-label={`${inUse ? t("prov.inUse") : t("prov.use")}: ${model}`}
                              style={inUse ? { background: "var(--accent-soft)", borderColor: "var(--accent)", color: "var(--accent-text)" } : undefined}
                              onClick={() => { s.setActive(pid, model); setManual(model); }}
                            >
                              {inUse ? <><Icon name="check" size={15} /> {t("prov.inUse")}</> : t("prov.use")}
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                  <AnimatePresence>
                    {filtered.length === 0 && (
                      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="px-5 py-6 text-center text-[14px]" style={{ color: "var(--fg-muted)" }}>
                        {t("prov.noMatch")}
                      </motion.p>
                    )}
                  </AnimatePresence>
                  {filtered.length > limit && (
                    <div className="hairline-top p-3 text-center">
                      <button type="button" className="btn btn-sm" onClick={() => setLimit((l) => l + PAGE)}>
                        {t("prov.more", { n: n(Math.min(PAGE, filtered.length - limit)) })}
                      </button>
                    </div>
                  )}
                  <p className="hairline-top hint px-5 py-3">{t("prov.testHint")}</p>
                </>
              )}
            </section>
          </div>
        </div>
      </div>
    </Page>
  );
}
