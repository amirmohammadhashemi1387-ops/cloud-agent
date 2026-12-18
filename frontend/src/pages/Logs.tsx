import { useCallback, useEffect, useState } from "react";
import { useI18n } from "@/i18n";
import { ApiError, fetchSystemLogs, type SystemLogEntry } from "@/lib/api";
import { Icon } from "@/components/Icon";

export default function Logs() {
  const { t, dir } = useI18n();
  const [entries, setEntries] = useState<SystemLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState("all");
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");

  const copyLogs = async () => {
    const payload = visible.map((entry) => ({
      time: entry.timestamp,
      service: entry.service,
      category: entry.category,
      status: entry.status,
      code: entry.code,
      duration_ms: entry.duration_ms,
      request_id: entry.request_id ?? null,
      stage: entry.stage ?? null,
      error_type: entry.error_type ?? null,
      provider: entry.provider ?? null,
      model: entry.model ?? null,
    }));
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
  };

  const refresh = useCallback(async (signal?: AbortSignal) => {
    try {
      const rows = await fetchSystemLogs(signal);
      setEntries(rows);
      setFailed(false);
    } catch (error) {
      if (!(error instanceof ApiError && error.kind === "aborted")) setFailed(true);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller.signal);
    const interval = window.setInterval(() => { void refresh(); }, 20_000);
    return () => { controller.abort(); window.clearInterval(interval); };
  }, [refresh]);

  const visible = entries.filter((entry) => filter === "all" || (filter === "errors" ? entry.status >= 400 : entry.category === filter));
  const filters = [
    ["all", dir === "rtl" ? "همه" : "All"],
    ["errors", dir === "rtl" ? "خطاها" : "Errors"],
    ["chat", dir === "rtl" ? "گفتگو" : "Chat"],
    ["browser", dir === "rtl" ? "مرورگر" : "Browser"],
    ["files", dir === "rtl" ? "فایل‌ها" : "Files"],
    ["providers", dir === "rtl" ? "ارائه‌دهنده‌ها" : "Providers"],
  ];

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">{t("logs.title")}</h1>
          <p className="mt-1 max-w-2xl text-sm" style={{ color: "var(--fg-muted)" }}>{t("logs.subtitle")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-secondary btn-sm" onClick={copyLogs} disabled={visible.length === 0}>
            <Icon name="copy" size={16} /> {copyState === "copied" ? (dir === "rtl" ? "کپی شد" : "Copied") : copyState === "failed" ? (dir === "rtl" ? "کپی ناموفق بود" : "Copy failed") : (dir === "rtl" ? "کپی گزارش‌ها" : "Copy logs")}
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setLoading(true); void refresh(); }} disabled={loading}>
            <Icon name="refresh" size={16} /> {t("logs.refresh")}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label={t("logs.type")}>
        {filters.map(([value, label]) => (
          <button key={value} type="button" className={filter === value ? "btn btn-primary btn-sm" : "btn btn-quiet btn-sm"} onClick={() => setFilter(value)} aria-pressed={filter === value}>{label}</button>
        ))}
      </div>

      <section className="overflow-hidden rounded-xl border" style={{ borderColor: "var(--line)", background: "var(--surface)" }}>
        <div className="flex items-center justify-between border-b px-4 py-3" style={{ borderColor: "var(--line)" }}>
          <span className="text-sm font-medium">{t("logs.count", { n: visible.length })}</span>
          <span className="text-xs" style={{ color: "var(--fg-subtle)" }}>{dir === "rtl" ? "به‌روزرسانی خودکار هر ۲۰ ثانیه" : "Auto-refresh every 20 seconds"}</span>
        </div>
        {loading && entries.length === 0 ? <p className="p-6 text-sm" style={{ color: "var(--fg-muted)" }}>{t("logs.loading")}</p> : null}
        {failed && entries.length === 0 ? <p className="p-6 text-sm" style={{ color: "var(--danger)" }}>{t("logs.error")}</p> : null}
        {!loading && !failed && visible.length === 0 ? <p className="p-6 text-sm" style={{ color: "var(--fg-muted)" }}>{t("logs.empty")}</p> : null}
        {visible.length > 0 && <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-start text-sm">
            <thead style={{ background: "var(--bg-sunken)", color: "var(--fg-muted)" }}>
              <tr>
                {[t("logs.time"), t("logs.service"), t("logs.type"), t("logs.status"), dir === "rtl" ? "مرحله / خطا" : "Stage / Error", dir === "rtl" ? "درخواست" : "Request ID", t("logs.duration")].map((label) => <th key={label} className="px-4 py-3 font-medium text-start">{label}</th>)}
              </tr>
            </thead>
            <tbody>
              {visible.map((entry, index) => <tr key={entry.timestamp + entry.category + index} className="border-t" style={{ borderColor: "var(--line)" }}>
                <td className="whitespace-nowrap px-4 py-3 tabular-nums">{new Date(entry.timestamp).toLocaleString()}</td>
                <td className="px-4 py-3">{entry.service}</td>
                <td className="px-4 py-3 capitalize">{entry.category}</td>
                <td className="px-4 py-3"><span className="inline-flex items-center gap-2"><span className="dot" data-tone={entry.status < 400 ? "ok" : "bad"} />{entry.code}</span></td>
                <td className="px-4 py-3">
                  <div>{entry.stage || "—"}</div>
                  {entry.error_type && <div className="text-xs" style={{ color: "var(--danger)" }}>{entry.error_type}</div>}
                  {(entry.provider || entry.model) && <div className="mt-1 text-xs" style={{ color: "var(--fg-muted)" }}>{[entry.provider, entry.model].filter(Boolean).join(" · ")}</div>}
                </td>
                <td className="px-4 py-3 font-mono text-xs">{entry.request_id || "—"}</td>
                <td className="whitespace-nowrap px-4 py-3 tabular-nums">{entry.duration_ms} ms</td>
              </tr>)}
            </tbody>
          </table>
        </div>}
      </section>

      <div className="flex gap-3 rounded-xl border p-4 text-sm" style={{ borderColor: "var(--line)", background: "var(--bg-sunken)", color: "var(--fg-muted)" }}>
        <Icon name="info" size={18} />
        <p>{t("logs.notice")}</p>
      </div>
    </div>
  );
}
