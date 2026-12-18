import { useEffect, useRef, type RefObject } from "react";
import { animate, stagger } from "animejs";

/**
 * Anime.js is used for (1) staggered reveal of content blocks, (2) number tweens,
 * (3) determinate progress bars and (4) press micro-interactions.
 * Motion (framer) owns route/menu/dialog transitions, so the two never animate the same element.
 */

export const prefersReducedMotion = () =>
  typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Fade/slide children matching `selector` in, one after another. Runs once per mount. */
export function useStaggerReveal<T extends HTMLElement>(selector = "[data-reveal]", deps: unknown[] = []): RefObject<T | null> {
  const ref = useRef<T>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root || prefersReducedMotion()) return;
    const targets = root.querySelectorAll<HTMLElement>(selector);
    if (!targets.length) return;
    const a = animate(targets, {
      opacity: [0, 1],
      translateY: [10, 0],
      duration: 420,
      delay: stagger(55),
      ease: "outCubic",
    });
    return () => { a.revert(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return ref;
}

/** Tween a number into an element's text content. */
export function useCountUp(value: number, format: (n: number) => string): RefObject<HTMLSpanElement | null> {
  const ref = useRef<HTMLSpanElement>(null);
  const prev = useRef(0);
  const fmt = useRef(format);
  fmt.current = format;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersReducedMotion() || prev.current === value) {
      el.textContent = fmt.current(value);
      prev.current = value;
      return;
    }
    const state = { n: prev.current };
    const a = animate(state, {
      n: value,
      duration: 700,
      ease: "outExpo",
      onUpdate: () => { el.textContent = fmt.current(Math.round(state.n)); },
      onComplete: () => { el.textContent = fmt.current(value); },
    });
    prev.current = value;
    return () => { a.pause(); el.textContent = fmt.current(value); };
  }, [value]);
  return ref;
}

/** Determinate progress bar (0..1) drawn with a scaleX tween. */
export function useProgressBar(fraction: number): RefObject<HTMLElement | null> {
  const ref = useRef<HTMLElement>(null);
  const prev = useRef(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const to = Math.max(0, Math.min(1, fraction));
    if (prefersReducedMotion()) {
      el.style.transform = `scaleX(${to})`;
      prev.current = to;
      return;
    }
    const a = animate(el, { scaleX: [prev.current, to], duration: 450, ease: "outQuart" });
    prev.current = to;
    return () => { a.pause(); el.style.transform = `scaleX(${to})`; };
  }, [fraction]);
  return ref;
}

/** Quick confirmation pulse on an element (copy buttons, saved states). */
export function pulse(el: Element | null) {
  if (!el || prefersReducedMotion()) return;
  animate(el, { scale: [1, 1.14, 1], duration: 320, ease: "outBack" });
}
