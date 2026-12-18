import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n";
import { pulse } from "@/anim/anime";
import { Icon } from "./Icon";

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for non-secure contexts / older browsers
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch { ok = false; }
    ta.remove();
    return ok;
  }
}

interface Props {
  text: string;
  label: string;
  showLabel?: boolean;
  className?: string;
}

export function CopyButton({ text, label, showLabel, className = "btn btn-quiet btn-sm" }: Props) {
  const { t } = useI18n();
  const [done, setDone] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const onClick = async () => {
    if (!(await copyText(text))) return;
    setDone(true);
    pulse(ref.current);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setDone(false), 1600);
  };

  return (
    <button ref={ref} type="button" className={`${className} ${showLabel ? "" : "btn-icon"}`} onClick={onClick} aria-label={done ? t("common.copied") : label} title={label}>
      <Icon name={done ? "check" : "copy"} size={16} style={done ? { color: "var(--ok)" } : undefined} />
      {showLabel && <span>{done ? t("common.copied") : t("common.copy")}</span>}
      <span className="sr-only" role="status">{done ? t("common.copied") : ""}</span>
    </button>
  );
}
