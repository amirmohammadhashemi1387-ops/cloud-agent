import { LANGUAGES, useI18n } from "@/i18n";
import { THEMES, useTheme } from "@/theme";
import { Icon } from "./Icon";
import { Popover } from "./Popover";

/** Language options. `role` switches between menu semantics (popover) and radio semantics (settings page). */
export function LanguageList({ onPick, variant = "menu" }: { onPick?: () => void; variant?: "menu" | "grid" }) {
  const { lang, setLang, t } = useI18n();
  const menu = variant === "menu";
  return (
    <div
      role={menu ? undefined : "group"}
      aria-label={menu ? undefined : t("common.language")}
      className={variant === "grid" ? "grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-5" : "p-1.5"}
    >
      {LANGUAGES.map((l) => (
        <button
          key={l.code}
          type="button"
          role={menu ? "menuitemradio" : undefined}
          aria-checked={menu ? lang === l.code : undefined}
          aria-pressed={menu ? undefined : lang === l.code}
          lang={l.code}
          dir={l.dir}
          className={variant === "grid" ? "menu-item border" : "menu-item"}
          style={variant === "grid" ? { borderColor: lang === l.code ? "var(--accent)" : "var(--line)" } : undefined}
          onClick={() => { setLang(l.code); onPick?.(); }}
        >
          <span className="flex-1 text-start">{l.native}</span>
          <span className="mono text-[11px]" style={{ color: "var(--fg-subtle)" }}>{l.code}</span>
          {lang === l.code && <Icon name="check" size={16} style={{ color: "var(--accent-text)" }} />}
        </button>
      ))}
    </div>
  );
}

export function ThemeList({ onPick, variant = "menu" }: { onPick?: () => void; variant?: "menu" | "grid" }) {
  const { theme, setTheme } = useTheme();
  const { t } = useI18n();
  const menu = variant === "menu";
  return (
    <div
      role={menu ? undefined : "group"}
      aria-label={menu ? undefined : t("common.theme")}
      className={variant === "grid" ? "grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4" : "p-1.5"}
    >
      {THEMES.map((th) => (
        <button
          key={th.id}
          type="button"
          role={menu ? "menuitemradio" : undefined}
          aria-checked={menu ? theme.id === th.id : undefined}
          aria-pressed={menu ? undefined : theme.id === th.id}
          className={variant === "grid" ? "menu-item border" : "menu-item"}
          style={variant === "grid" ? { borderColor: theme.id === th.id ? "var(--accent)" : "var(--line)", minHeight: 56 } : undefined}
          onClick={() => { setTheme(th.id); onPick?.(); }}
        >
          <Swatch colors={th.swatch} />
          <span className="flex-1 text-start">
            <span className="block">{th.name}</span>
            <span className="block text-[12px]" style={{ color: "var(--fg-subtle)" }}>
              {th.scheme === "dark" ? t("common.dark") : t("common.light")}
            </span>
          </span>
          {theme.id === th.id && <Icon name="check" size={16} style={{ color: "var(--accent-text)" }} />}
        </button>
      ))}
    </div>
  );
}

function Swatch({ colors }: { colors: [string, string, string] }) {
  return (
    <span
      aria-hidden="true"
      className="relative flex-none overflow-hidden"
      style={{ width: 32, height: 32, borderRadius: 9, background: colors[0], border: "1px solid var(--line-strong)" }}
    >
      <span className="absolute" style={{ inset: "9px 5px 5px 5px", borderRadius: 4, background: colors[1] }} />
      <span className="absolute" style={{ width: 9, height: 9, borderRadius: 9, background: colors[2], top: 4, insetInlineEnd: 4 }} />
    </span>
  );
}

export function LanguageMenu() {
  const { lang, t } = useI18n();
  const cur = LANGUAGES.find((l) => l.code === lang);
  return (
    <Popover
      triggerLabel={t("common.language")}
      trigger={<><Icon name="language" size={18} /><span className="hidden text-[13px] sm:inline">{cur?.native}</span></>}
      triggerClassName="btn btn-quiet btn-sm px-2.5"
      panelClassName="w-56"
    >
      {({ close }) => <LanguageList onPick={close} />}
    </Popover>
  );
}

export function ThemeMenu() {
  const { t } = useI18n();
  const { theme } = useTheme();
  return (
    <Popover
      triggerLabel={`${t("common.theme")}: ${theme.name}`}
      trigger={<Icon name="palette" size={18} />}
      triggerClassName="btn btn-quiet btn-sm btn-icon"
      panelClassName="w-64"
    >
      {({ close }) => <ThemeList onPick={close} />}
    </Popover>
  );
}
