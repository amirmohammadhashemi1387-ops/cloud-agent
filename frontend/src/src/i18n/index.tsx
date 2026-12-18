import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import en, { type MessageKey, type Messages } from "./locales/en";
import fa from "./locales/fa";
import ar from "./locales/ar";
import de from "./locales/de";
import fr from "./locales/fr";
import tr from "./locales/tr";
import es from "./locales/es";
import ru from "./locales/ru";
import zhCN from "./locales/zh-CN";
import ja from "./locales/ja";

export type LangCode = "fa" | "en" | "ar" | "de" | "fr" | "tr" | "es" | "ru" | "zh-CN" | "ja";

export interface LangMeta {
  code: LangCode;
  native: string;
  dir: "ltr" | "rtl";
  fontHref?: string;
}

const GF = "https://fonts.googleapis.com/css2?display=swap&";

/** Adding a language = one entry here + one file in ./locales. */
export const LANGUAGES: LangMeta[] = [
  { code: "en", native: "English", dir: "ltr", fontHref: `${GF}family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500` },
  { code: "fa", native: "فارسی", dir: "rtl", fontHref: `${GF}family=Vazirmatn:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500` },
  { code: "ar", native: "العربية", dir: "rtl", fontHref: `${GF}family=Vazirmatn:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500` },
  { code: "de", native: "Deutsch", dir: "ltr", fontHref: `${GF}family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500` },
  { code: "fr", native: "Français", dir: "ltr", fontHref: `${GF}family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500` },
  { code: "tr", native: "Türkçe", dir: "ltr", fontHref: `${GF}family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500` },
  { code: "es", native: "Español", dir: "ltr", fontHref: `${GF}family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500` },
  { code: "ru", native: "Русский", dir: "ltr", fontHref: `${GF}family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500` },
  { code: "zh-CN", native: "简体中文", dir: "ltr", fontHref: `${GF}family=Noto+Sans+SC:wght@400;500;700&family=JetBrains+Mono:wght@400;500` },
  { code: "ja", native: "日本語", dir: "ltr", fontHref: `${GF}family=Noto+Sans+JP:wght@400;500;700&family=JetBrains+Mono:wght@400;500` },
];

const DICTS: Record<LangCode, Messages> = { en, fa, ar, de, fr, tr, es, ru, "zh-CN": zhCN, ja };
const STORAGE_KEY = "ca.lang";

function isLang(v: unknown): v is LangCode {
  return typeof v === "string" && v in DICTS;
}

export function detectInitialLang(): LangCode {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isLang(saved)) return saved;
  } catch { /* storage unavailable */ }
  const prefs = typeof navigator !== "undefined" ? navigator.languages ?? [navigator.language] : [];
  for (const raw of prefs) {
    const lower = (raw || "").toLowerCase();
    if (lower.startsWith("zh")) return "zh-CN";
    const base = lower.split("-")[0];
    const hit = LANGUAGES.find((l) => l.code.toLowerCase() === base);
    if (hit) return hit.code;
  }
  return "en";
}

type Vars = Record<string, string | number>;

interface I18nValue {
  lang: LangCode;
  dir: "ltr" | "rtl";
  setLang: (code: LangCode) => void;
  t: (key: MessageKey, vars?: Vars) => string;
  n: (value: number) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

const loadedFonts = new Set<string>();
function ensureFont(href?: string) {
  if (!href || loadedFonts.has(href) || typeof document === "undefined") return;
  loadedFonts.add(href);
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  link.referrerPolicy = "no-referrer";
  document.head.appendChild(link);
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<LangCode>(detectInitialLang);
  const meta = LANGUAGES.find((l) => l.code === lang) ?? LANGUAGES[0];

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = meta.dir;
    ensureFont(meta.fontHref);
  }, [lang, meta]);

  const setLang = useCallback((code: LangCode) => {
    setLangState(code);
    try { localStorage.setItem(STORAGE_KEY, code); } catch { /* ignore */ }
  }, []);

  const value = useMemo<I18nValue>(() => {
    const dict = DICTS[lang];
    const nf = new Intl.NumberFormat(lang);
    return {
      lang,
      dir: meta.dir,
      setLang,
      n: (v) => nf.format(v),
      t: (key, vars) => {
        let s = dict[key] ?? en[key] ?? key;
        if (vars) for (const k of Object.keys(vars)) s = s.split(`{${k}}`).join(String(vars[k]));
        return s;
      },
    };
  }, [lang, meta.dir, setLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}
