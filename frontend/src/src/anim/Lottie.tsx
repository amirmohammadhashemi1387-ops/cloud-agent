import { useEffect, useRef, useState } from "react";
import type { AnimationItem } from "lottie-web";
import { LOTTIE_LOOPS, lottieData, type LottieKind } from "./lottieData";
import { prefersReducedMotion } from "./anime";

interface Props {
  kind: LottieKind;
  size?: number;
  tone?: "accent" | "ok" | "bad" | "muted";
  className?: string;
}

/**
 * Lottie player. The light SVG build is loaded on demand the first time any
 * animation mounts, so it never blocks first paint. A CSS fallback is shown until it's ready
 * (and permanently if the player fails to load).
 */
export function Lottie({ kind, size = 40, tone = "accent", className }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let item: AnimationItem | undefined;
    let cancelled = false;
    setReady(false);
    import("lottie-web/build/player/lottie_light")
      .then((mod) => {
        if (cancelled || !host.current) return;
        const reduced = prefersReducedMotion();
        item = mod.default.loadAnimation({
          container: host.current,
          renderer: "svg",
          loop: reduced ? false : LOTTIE_LOOPS[kind],
          autoplay: !reduced,
          animationData: lottieData(kind),
          rendererSettings: { preserveAspectRatio: "xMidYMid meet", progressiveLoad: true },
        });
        if (reduced) {
          const last = Math.max(0, item.totalFrames - 1);
          item.goToAndStop(LOTTIE_LOOPS[kind] ? Math.round(last * 0.6) : last, true);
        }
        setReady(true);
      })
      .catch(() => { /* keep CSS fallback */ });
    return () => {
      cancelled = true;
      item?.destroy();
    };
  }, [kind]);

  const looping = LOTTIE_LOOPS[kind];
  return (
    <span className={`lottie-host ${className ?? ""}`} data-tone={tone} style={{ width: size, height: size, position: "relative" }} aria-hidden="true">
      <div ref={host} style={{ width: size, height: size, visibility: ready ? "visible" : "hidden" }} />
      {!ready && looping && (
        <span className="css-spinner" style={{ position: "absolute", inset: "50%", width: size * 0.5, height: size * 0.5, margin: `${-size * 0.25}px 0 0 ${-size * 0.25}px` }} />
      )}
    </span>
  );
}
