/**
 * Small hand-built Lottie animations (no external asset files needed).
 * Colours are intentionally neutral white: `.lottie-host` in index.css recolours
 * every stroke/fill with `currentColor`, so animations follow the active theme.
 */

export type LottieKind = "spinner" | "dots" | "agent" | "success" | "error" | "empty";

type Num = number;
const still = (k: unknown) => ({ a: 0, k });
const lin = { i: { x: [1], y: [1] }, o: { x: [0], y: [0] } };
const ease = { i: { x: [0.3], y: [1] }, o: { x: [0.4], y: [0] } };

function anim(keys: Array<[Num, Num | Num[]]>, curve: typeof lin | typeof ease = ease) {
  return {
    a: 1,
    k: keys.map(([t, v], idx) => {
      const s = Array.isArray(v) ? v : [v];
      return idx === keys.length - 1 ? { t, s } : { t, s, ...curve };
    }),
  };
}

const white = [1, 1, 1, 1];
const stroke = (w: Num) => ({ ty: "st", c: still(white), o: still(100), w: still(w), lc: 2, lj: 2, ml: 4, nm: "Stroke" });
const fill = () => ({ ty: "fl", c: still(white), o: still(100), r: 1, nm: "Fill" });
const ellipse = (d: Num) => ({ ty: "el", p: still([0, 0]), s: still([d, d]), d: 1, nm: "Ellipse" });
const path = (pts: Array<[Num, Num]>, closed = false) => ({
  ty: "sh",
  ks: still({ c: closed, v: pts, i: pts.map(() => [0, 0]), o: pts.map(() => [0, 0]) }),
  nm: "Path",
});
const trim = (start: unknown, end: unknown) => ({ ty: "tm", s: start, e: end, o: still(0), m: 1, nm: "Trim" });
const xf = () => ({
  ty: "tr", p: still([0, 0]), a: still([0, 0]), s: still([100, 100]), r: still(0), o: still(100), sk: still(0), sa: still(0),
});
const group = (items: unknown[]) => ({ ty: "gr", it: [...items, xf()], nm: "Group" });

interface LayerOpts { r?: unknown; p?: unknown; s?: unknown }
function layer(ind: Num, op: Num, shapes: unknown[], o: LayerOpts = {}) {
  return {
    ddd: 0, ind, ty: 4, nm: `L${ind}`, sr: 1,
    ks: {
      o: still(100),
      r: o.r ?? still(0),
      p: o.p ?? still([50, 50, 0]),
      a: still([0, 0, 0]),
      s: o.s ?? still([100, 100, 100]),
    },
    ao: 0, shapes, ip: 0, op, st: 0, bm: 0,
  };
}

function doc(op: Num, layers: unknown[]) {
  return { v: "5.7.0", fr: 60, ip: 0, op, w: 100, h: 100, nm: "ca", ddd: 0, assets: [], layers };
}

function spinner() {
  const op = 60;
  return doc(op, [
    layer(1, op, [group([ellipse(56), trim(still(0), still(68)), stroke(8)])], { r: anim([[0, 0], [op, 360]], lin) }),
  ]);
}

function dots() {
  const op = 48;
  const dot = (ind: Num, x: Num, delay: Num) =>
    layer(ind, op, [group([ellipse(16), fill()])], {
      p: still([x, 50, 0]),
      s: anim(
        [
          [0, [60, 60, 100]], ...(delay > 0 ? ([[delay, [60, 60, 100]]] as Array<[Num, Num[]]>) : []),
          [delay + 12, [115, 115, 100]], [delay + 26, [60, 60, 100]], [op, [60, 60, 100]],
        ],
      ),
    });
  return doc(op, [dot(1, 24, 0), dot(2, 50, 8), dot(3, 76, 16)]);
}

function agent() {
  const op = 120;
  return doc(op, [
    layer(1, op, [group([ellipse(74), trim(still(0), still(32)), stroke(6)])], { r: anim([[0, 0], [op, 360]], lin) }),
    layer(2, op, [group([ellipse(48), trim(still(0), still(52)), stroke(6)])], { r: anim([[0, 360], [op, 0]], lin) }),
    layer(3, op, [group([ellipse(14), fill()])], {
      s: anim([[0, [80, 80, 100]], [60, [120, 120, 100]], [op, [80, 80, 100]]]),
    }),
  ]);
}

function ring(draw: Num) {
  return layer(1, 110, [group([ellipse(76), trim(still(0), anim([[0, 0], [draw, 100]])), stroke(6)])], { r: still(-90) });
}

function success() {
  const op = 110;
  return doc(op, [
    ring(26),
    layer(2, op, [group([path([[-17, 1], [-6, 12], [17, -12]]), trim(still(0), anim([[22, 0], [42, 100]])), stroke(7)])]),
  ]);
}

function error() {
  const op = 110;
  const line = (a: [Num, Num], b: [Num, Num], from: Num) =>
    group([path([a, b]), trim(still(0), anim([[from, 0], [from + 16, 100]])), stroke(7)]);
  return doc(op, [
    ring(26),
    layer(2, op, [line([-15, -15], [15, 15], 22), line([15, -15], [-15, 15], 32)]),
  ]);
}

function empty() {
  const op = 120;
  const tray = path([[-32, -4], [-19, -26], [19, -26], [32, -4], [32, 22], [-32, 22]], true);
  const slot = path([[-32, -4], [-11, -4], [-7, 5], [7, 5], [11, -4], [32, -4]]);
  return doc(op, [
    layer(1, op, [
      group([tray, trim(still(0), anim([[0, 0], [44, 100]])), stroke(4)]),
      group([slot, trim(still(0), anim([[14, 0], [54, 100]])), stroke(4)]),
    ]),
  ]);
}

const builders: Record<LottieKind, () => object> = { spinner, dots, agent, success, error, empty };
const cache = new Map<LottieKind, object>();

export function lottieData(kind: LottieKind): object {
  let d = cache.get(kind);
  if (!d) { d = builders[kind](); cache.set(kind, d); }
  // lottie mutates its input; always hand it a copy
  return JSON.parse(JSON.stringify(d));
}

export const LOTTIE_LOOPS: Record<LottieKind, boolean> = {
  spinner: true, dots: true, agent: true, success: false, error: false, empty: false,
};
