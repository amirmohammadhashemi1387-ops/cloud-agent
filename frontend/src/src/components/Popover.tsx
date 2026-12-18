import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useI18n } from "@/i18n";

interface RenderArgs { close: () => void }

interface Props {
  /** Trigger content. Rendered inside a <button>. */
  trigger: ReactNode;
  triggerLabel: string;
  triggerClassName?: string;
  /** Panel content. Items should carry role="menuitemradio|menuitem|option" for arrow-key navigation. */
  children: (args: RenderArgs) => ReactNode;
  panelClassName?: string;
  align?: "start" | "end";
  /** Open upwards (composer) instead of downwards (top bar). */
  placement?: "bottom" | "top";
  role?: "menu" | "listbox";
}

/**
 * Anchored popover with Motion enter/exit, outside-click + Escape dismissal,
 * focus return, and roving arrow-key navigation.
 */
export function Popover({
  trigger, triggerLabel, triggerClassName = "btn btn-quiet btn-sm", children,
  panelClassName = "", align = "end", placement = "bottom", role = "menu",
}: Props) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  const { dir } = useI18n();

  const close = useCallback((returnFocus = true) => {
    setOpen(false);
    if (returnFocus) btn.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      const items = panel.current?.querySelectorAll<HTMLElement>("[role^='menuitem'],[role='option']");
      const selected = panel.current?.querySelector<HTMLElement>("[aria-checked='true'],[aria-selected='true']");
      (selected ?? items?.[0])?.focus();
    }, 30);
    return () => clearTimeout(t);
  }, [open]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) return;
    if (e.key === "Escape") { e.stopPropagation(); close(); return; }
    if (e.key === "Tab") { setOpen(false); return; }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    const items = Array.from(panel.current?.querySelectorAll<HTMLElement>("[role^='menuitem'],[role='option']") ?? []);
    if (!items.length) return;
    e.preventDefault();
    const cur = items.indexOf(document.activeElement as HTMLElement);
    let next = cur;
    if (e.key === "ArrowDown") next = (cur + 1) % items.length;
    if (e.key === "ArrowUp") next = (cur - 1 + items.length) % items.length;
    if (e.key === "Home") next = 0;
    if (e.key === "End") next = items.length - 1;
    items[next]?.focus();
  };

  const y = placement === "top" ? 6 : -6;
  const pos = placement === "top" ? "bottom-full mb-2" : "top-full mt-2";
  const side = align === "end" ? "end-0" : "start-0";

  return (
    <div ref={root} className="relative" onKeyDown={onKeyDown} dir={dir}>
      <button
        ref={btn}
        type="button"
        className={triggerClassName}
        aria-haspopup={role}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={triggerLabel}
        onClick={() => setOpen((v) => !v)}
      >
        {trigger}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            ref={panel}
            id={id}
            role={role}
            aria-label={triggerLabel}
            className={`popover absolute z-50 ${pos} ${side} ${panelClassName}`}
            initial={{ opacity: 0, y, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y, scale: 0.97, transition: { duration: 0.12 } }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformOrigin: `${placement === "top" ? "bottom" : "top"} ${align === "end" ? "right" : "left"}` }}
          >
            {children({ close: () => close() })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
