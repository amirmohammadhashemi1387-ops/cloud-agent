import { useI18n } from "@/i18n";
import type { MessageKey } from "@/i18n/locales/en";
import { useCountUp, useProgressBar, useStaggerReveal } from "@/anim/anime";
import { Lottie } from "@/anim/Lottie";
import { Icon, type IconName } from "@/components/Icon";
import { Page, PageHeader } from "@/components/ui";
import { providerLabel } from "@/lib/label";
import { hrefFor, type RouteId } from "@/lib/route";
import { useHealth, type ServiceStatus } from "@/store/health";
import { useSession } from "@/store/session";
import { PROVIDERS } from "@/lib/providers";

function statusMeta(s: ServiceStatus): { key: MessageKey; tone?: "ok" | "bad" | "warn" } {
  if (s === "online") return { key: "status.online", tone: "ok" };
  if (s === "checking") return { key: "status.checking" };
  if (s === "unconfigured") return { key: "status.unconfigured", tone: "warn" };
  return { key: "status.offline", tone: "bad" };
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="row justify-between" style={{ minHeight: 52 }}>
      <dt className="text-[14px]" style={{ color: "var(--fg-muted)" }}>{label}</dt>
      <dd className="m-0 flex min-w-0 items-center gap-2 text-[14px] font-medium">{children}</dd>
    </div>
  );
}

function Count({ value }: { value: number }) {
  const { n } = useI18n();
  const ref = useCountUp(value, n);
  return <span ref={ref} className="num">{n(value)}</span>;
}

const QUICK: Array<{ route: RouteId; icon: IconName; title: MessageKey; desc: MessageKey }> = [
  { route: "chat", icon: "chat", title: "nav.chat", desc: "home.quick.chat" },
  { route: "providers", icon: "plug", title: "nav.providers", desc: "home.quick.providers" },
  { route: "browser", icon: "globe", title: "nav.browser", desc: "home.quick.browser" },
  { route: "files", icon: "file", title: "nav.files", desc: "home.quick.files" },
];

export default function Home() {
  const { t, n } = useI18n();
  const health = useHealth();
  const { state, healthyModels, keyedProviders } = useSession();
  const root = useStaggerReveal<HTMLDivElement>();

  const gw = statusMeta(health.gateway);
  const ag = statusMeta(health.agent);
  const active = state.active;
  const anyModels = PROVIDERS.some((p) => state.providers[p.id].models.length > 0);

  const steps: Array<{ key: MessageKey; done: boolean; to: RouteId }> = [
    { key: "home.step.key", done: keyedProviders > 0, to: "providers" },
    { key: "home.step.models", done: anyModels, to: "providers" },
    { key: "home.step.test", done: healthyModels.length > 0, to: "providers" },
    { key: "home.step.chat", done: state.hasChatted, to: "chat" },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  const bar = useProgressBar(doneCount / steps.length);
  const nextStep = steps.find((s) => !s.done);

  return (
    <Page wide>
      <div ref={root}>
        <PageHeader
          title={t("home.title")}
          subtitle={t("home.subtitle")}
          actions={
            <button type="button" className="btn btn-sm" onClick={health.recheck} disabled={health.agent === "checking"}>
              <Icon name="refresh" size={16} />
              {t("home.recheck")}
            </button>
          }
        />

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="panel" data-reveal aria-labelledby="svc-h">
            <h2 id="svc-h" className="px-4 pt-4 text-[13px] font-semibold uppercase tracking-wide" style={{ color: "var(--fg-subtle)" }}>
              {t("home.services")}
            </h2>
            <dl className="m-0 mt-2">
              <Row label={t("home.gateway")}>
                {health.gateway === "checking" ? <Lottie kind="spinner" size={20} /> : <span className="dot" data-tone={gw.tone} />}
                <span>{t(gw.key)}</span>
              </Row>
              <Row label={t("home.agent")}>
                {health.agent === "checking" ? <Lottie kind="spinner" size={20} /> : <span className="dot" data-tone={ag.tone} />}
                <span>{t(ag.key)}</span>
                {health.agent === "online" && health.ms !== null && (
                  <span className="num" style={{ color: "var(--fg-subtle)" }}>{t("home.latency", { ms: n(health.ms) })}</span>
                )}
              </Row>
              <Row label={t("home.activeModel")}>
                {active ? (
                  <span className="mono ltr-text truncate" title={`${providerLabel(active.providerId, t)} · ${active.model}`}>
                    {providerLabel(active.providerId, t)} · {active.model}
                  </span>
                ) : (
                  <span style={{ color: "var(--fg-subtle)" }}>{t("home.noModel")}</span>
                )}
              </Row>
              <Row label={t("home.healthyModels")}>
                <Count value={healthyModels.length} />
              </Row>
            </dl>
          </section>

          <section className="panel flex flex-col" data-reveal aria-labelledby="setup-h">
            <div className="flex items-baseline justify-between px-4 pt-4">
              <h2 id="setup-h" className="text-[13px] font-semibold uppercase tracking-wide" style={{ color: "var(--fg-subtle)" }}>
                {t("home.setup")}
              </h2>
              <span className="num text-[13px]" style={{ color: "var(--fg-muted)" }}>
                {t("home.setupCount", { done: n(doneCount), total: n(steps.length) })}
              </span>
            </div>
            <div className="px-4 pt-3">
              <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={doneCount} aria-label={t("home.setup")}>
                <i ref={bar as React.RefObject<HTMLElement>} />
              </div>
            </div>
            <ol className="m-0 mt-2 list-none p-0">
              {steps.map((s, i) => (
                <li key={s.key} className="row" style={{ minHeight: 48 }}>
                  <span
                    className="num flex h-6 w-6 flex-none items-center justify-center rounded-full text-[12px] font-semibold"
                    style={s.done
                      ? { background: "var(--ok-soft)", color: "var(--ok)" }
                      : { border: "1px solid var(--line-strong)", color: "var(--fg-subtle)" }}
                    aria-hidden="true"
                  >
                    {s.done ? <Icon name="check" size={14} /> : n(i + 1)}
                  </span>
                  <span className="flex-1 text-[14px]" style={{ color: s.done ? "var(--fg-muted)" : "var(--fg)", textDecoration: s.done ? "line-through" : undefined, textDecorationColor: "var(--line-strong)" }}>
                    {t(s.key)}
                  </span>
                  {s === nextStep && (
                    <a className="btn btn-sm" href={hrefFor(s.to)} aria-label={t(s.key)}>
                      <Icon name="arrowRight" size={16} directional />
                    </a>
                  )}
                </li>
              ))}
            </ol>
          </section>
        </div>

        <section className="mt-8" data-reveal aria-labelledby="quick-h">
          <h2 id="quick-h" className="mb-3 text-[13px] font-semibold uppercase tracking-wide" style={{ color: "var(--fg-subtle)" }}>
            {t("home.quick")}
          </h2>
          <ul className="panel m-0 grid list-none gap-px overflow-hidden p-0 md:grid-cols-2" style={{ background: "var(--line)" }}>
            {QUICK.map((q) => (
              <li key={q.route} style={{ background: "var(--surface)" }}>
                <a
                  href={hrefFor(q.route)}
                  className="group flex items-center gap-4 p-4 no-underline transition-colors hover:bg-[var(--accent-soft)]"
                  style={{ color: "var(--fg)" }}
                >
                  <span className="flex h-10 w-10 flex-none items-center justify-center rounded-[10px]" style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}>
                    <Icon name={q.icon} size={20} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold">{t(q.title)}</span>
                    <span className="block text-[13px]" style={{ color: "var(--fg-muted)" }}>{t(q.desc)}</span>
                  </span>
                  <Icon name="chevronRight" size={18} directional className="transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" style={{ color: "var(--fg-subtle)" }} />
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Page>
  );
}
