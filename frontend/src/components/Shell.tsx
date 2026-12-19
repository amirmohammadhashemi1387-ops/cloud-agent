import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useI18n } from "@/i18n";
import type { MessageKey } from "@/i18n/locales/en";
import { ROUTES, hrefFor, type RouteId } from "@/lib/route";
import { useHealth } from "@/store/health";
import { Icon, Logo, type IconName } from "./Icon";
import { LanguageMenu, ThemeMenu } from "./Pickers";

export const NAV: Record<RouteId, { icon: IconName; label: MessageKey }> = {
  home: { icon: "home", label: "nav.home" },
  chat: { icon: "chat", label: "nav.chat" },
  providers: { icon: "plug", label: "nav.providers" },
  browser: { icon: "globe", label: "nav.browser" },
  files: { icon: "file", label: "nav.files" },
  settings: { icon: "settings", label: "nav.settings" },
  logs: { icon: "info", label: "nav.logs" },
};

function NavList({ route, onNavigate, layoutId }: { route: RouteId | "notfound"; onNavigate?: () => void; layoutId: string }) {
  const { t } = useI18n();
  return (
    <nav aria-label={t("nav.primary")} className="flex flex-col gap-1">
      {ROUTES.map((r) => {
        const current = route === r;
        return (
          <a
            key={r}
            href={hrefFor(r)}
            className="nav-item"
            aria-current={current ? "page" : undefined}
            onClick={onNavigate}
          >
            {current && (
              <motion.span
                layoutId={layoutId}
                className="absolute inset-0"
                style={{ background: "var(--accent-soft)", borderRadius: "var(--radius-sm)", boxShadow: "inset 2px 0 0 var(--accent)" }}
                transition={{ type: "spring", stiffness: 500, damping: 40 }}
              />
            )}
            <Icon name={NAV[r].icon} size={19} className="relative" style={current ? { color: "var(--accent-text)" } : undefined} />
            <span className="relative">{t(NAV[r].label)}</span>
          </a>
        );
      })}
    </nav>
  );
}

function Brand() {
  const { t } = useI18n();
  return (
    <a href={hrefFor("home")} className="app-brand flex items-center gap-3 no-underline" style={{ color: "var(--fg)" }}>
      <Logo size={32} />
      <span className="min-w-0">
        <span className="block text-[15px] font-semibold leading-tight">{t("app.name")}</span>
        <span className="block truncate text-[12px] leading-tight" style={{ color: "var(--fg-subtle)" }}>{t("app.tagline")}</span>
      </span>
    </a>
  );
}

function ServiceFoot() {
  const { t } = useI18n();
  const { agent } = useHealth();
  const label =
    agent === "online" ? t("status.online") : agent === "checking" ? t("status.checking") :
    agent === "unconfigured" ? t("status.unconfigured") : t("status.offline");
  const tone = agent === "online" ? "ok" : agent === "checking" ? undefined : agent === "unconfigured" ? "warn" : "bad";
  return (
    <div className="flex items-center gap-2 px-3 py-2 text-[13px]" style={{ color: "var(--fg-muted)" }} role="status">
      <span className="dot" data-tone={tone} />
      <span>{t("home.agent")}</span>
      <span style={{ color: "var(--fg-subtle)" }}>· {label}</span>
    </div>
  );
}

export function Shell({ route, title, children }: { route: RouteId | "notfound"; title: string; children: ReactNode }) {
  const { t, dir } = useI18n();
  const [drawer, setDrawer] = useState(false);
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);
  const menuBtn = useRef<HTMLButtonElement>(null);

  // Move focus to the new page on navigation (screen readers + keyboard users).
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    main.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [route]);

  // Drawer: close on Escape, lock scroll, close when growing to desktop.
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setDrawer(false); menuBtn.current?.focus(); } };
    const mq = matchMedia("(min-width: 1024px)");
    const onMq = () => mq.matches && setDrawer(false);
    document.addEventListener("keydown", onKey);
    mq.addEventListener("change", onMq);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      mq.removeEventListener("change", onMq);
      document.body.style.overflow = prev;
    };
  }, [drawer]);

  const offscreen = dir === "rtl" ? "100%" : "-100%";

  return (
    <div className="app-shell min-h-dvh lg:grid" style={{ gridTemplateColumns: "var(--sidebar-w) minmax(0, 1fr)" }}>
      <a href="#main" className="skip-link" onClick={(e) => { e.preventDefault(); main.current?.focus(); }}>{t("nav.skip")}</a>

      <aside className="app-sidebar sticky top-0 hidden h-dvh flex-col gap-6 border-e p-4 lg:flex" style={{ borderColor: "var(--line)", background: "color-mix(in srgb, var(--bg-sunken) 55%, transparent)" }}>
        <div className="px-1 pt-1"><Brand /></div>
        <NavList route={route} layoutId="nav-desktop" />
        <div className="mt-auto"><ServiceFoot /></div>
      </aside>

      <AnimatePresence>
        {drawer && (
          <div className="fixed inset-0 z-[70] lg:hidden">
            <motion.div
              className="absolute inset-0"
              style={{ background: "color-mix(in srgb, var(--bg-sunken) 70%, transparent)" }}
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}
              onClick={() => setDrawer(false)}
            />
            <motion.aside
              className="absolute inset-y-0 start-0 flex w-[min(86vw,300px)] flex-col gap-6 border-e p-4"
              style={{ background: "var(--surface)", borderColor: "var(--line-strong)" }}
              initial={{ x: offscreen }} animate={{ x: 0 }} exit={{ x: offscreen }}
              transition={{ type: "tween", duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              aria-label={t("nav.primary")}
            >
              <div className="flex items-center justify-between">
                <Brand />
                <button type="button" className="btn btn-quiet btn-sm btn-icon" aria-label={t("nav.close")} onClick={() => setDrawer(false)}>
                  <Icon name="close" size={18} />
                </button>
              </div>
              <NavList route={route} layoutId="nav-mobile" onNavigate={() => setDrawer(false)} />
              <div className="mt-auto"><ServiceFoot /></div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <div className="flex min-w-0 flex-col">
        <header className="app-topbar glass sticky top-0 z-40 flex items-center gap-2 border-x-0 border-t-0 px-3 sm:px-5" style={{ height: "var(--topbar-h)" }}>
          <button ref={menuBtn} type="button" className="btn btn-quiet btn-icon lg:hidden" aria-label={t("nav.menu")} aria-expanded={drawer} onClick={() => setDrawer(true)}>
            <Icon name="menu" size={20} />
          </button>
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span className="lg:hidden"><Logo size={22} /></span>
            <span className="truncate text-[15px] font-semibold">{title}</span>
          </div>
          <LanguageMenu />
          <ThemeMenu />
        </header>

        <main id="main" ref={main} tabIndex={-1} className="app-main min-w-0 w-full max-w-full flex-1 overflow-x-clip outline-none">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={route}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
