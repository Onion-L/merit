/* Mounts the window in its host: it waits for the app's font (the window measures its text with it), draws a first
   frame, plays the animation once the host has come into view, and keeps the design space at the scale of its host.
   In a page only. Gives back what undoes it all. */
import { meritEngine } from "./engine";
import { appFonts } from "./fonts";
import { layoutResume, TEMPLATE_DEFAULTS } from "./layout";
import { createWindow } from "./render";
import { TEMPLATE_IDS } from "./templates";
import { SAMPLE } from "./sample";
import type { Frame } from "./engine";
import type { Page, TemplateId } from "./types";

/** What a development session can ask of the window: the moment it shows, a moment to show, and to play again. */
export interface WindowDebug {
  /** How long the animation runs, in milliseconds. */
  duration: number;
  /** Where each part of the script starts: its name and its moment. */
  marks: { name: string; at: number }[];
  /** The moment (ms) the window shows now. */
  time: () => number;
  /** Shows the moment `t` (ms) and stops playing: for checking a frame. */
  seek: (t: number) => Frame;
  /** Plays again from the blank résumé. */
  replay: () => void;
}

declare global {
  interface Window {
    __merit?: WindowDebug;
  }
}

interface Hover {
  from: number;
  to: number;
  at: number;
}

/** What a frame narrower than `below` points shows of the window: its points from `from`, `width` across and 640 down (the page column is 284–1140). */
const NARROW = { below: 640, from: 274, width: 876 };

export function mountWindow(host: HTMLElement): () => void {
  let disposed = false;
  let stop: (() => void) | undefined;
  void appFonts().then(() => {
    if (disposed) return; // the host went while the font was on its way
    stop = start(host);
  });
  return () => {
    disposed = true;
    stop?.();
  };
}

function start(host: HTMLElement): () => void {
  /* each template as the inspector's picker shows it: the sample on a small page */
  const thumbs = {} as Record<TemplateId, Page>;
  for (const id of TEMPLATE_IDS) thumbs[id] = layoutResume({ ...SAMPLE, template: id, style: { ...SAMPLE.style, ...TEMPLATE_DEFAULTS[id]! } }).pages[0]!;

  const win = createWindow(host, thumbs);
  const scale = () => {
    const width = host.clientWidth;
    // a phone's frame is too narrow for the whole window to read: it shows the page column and the edges of the two panels
    const narrow = width < NARROW.below;
    win.k = width / (narrow ? NARROW.width : 1440);
    win.mw.style.setProperty("--k", String(win.k));
    win.mw.style.left = narrow ? `${-NARROW.from * win.k}px` : "";
  };
  scale();
  const resizer = new ResizeObserver(scale);
  resizer.observe(host);

  const engine = meritEngine();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let lastSig: Frame["sig"] | null = null;
  let playing = false;
  let started = 0;
  let held = false;
  let shown = 0;
  let frame = 0;
  let timer = 0;
  let watching: IntersectionObserver | null = null;
  /* A hover comes and goes over 100ms, as the app's controls answer the pointer. */
  const hovers = new Map<string, Hover>();

  const draw = (S: Frame) => {
    const under = new Set(S.pointer && S.pointer.o > 0.02 ? win.hit(S.pointer.x, S.pointer.y) : []);
    const nowAt = (key: string): number => {
      const tr = hovers.get(key);
      return tr ? tr.from + (tr.to - tr.from) * engine.easeOut((S.t - tr.at) / 100) : 0;
    };
    for (const key of under) if (!hovers.has(key) || hovers.get(key)!.to !== 1) hovers.set(key, { from: nowAt(key), to: 1, at: S.t });
    for (const [key, tr] of hovers) if (!under.has(key) && tr.to !== 0) hovers.set(key, { from: nowAt(key), to: 0, at: S.t });
    for (const [key, tr] of hovers) {
      const p = tr.from + (tr.to - tr.from) * engine.easeOut((S.t - tr.at) / 100);
      if (tr.to === 0 && p <= 0.004) hovers.delete(key);
      else (S.paint[key] ??= {}).hp = p;
    }
    // a part is drawn again when what it shows has changed since the frame before, and only then
    const prev = lastSig;
    S.changed = {
      head: !prev || prev.head !== S.sig.head,
      status: !prev || prev.status !== S.sig.status,
      left: !prev || prev.left !== S.sig.left,
      page: !prev || prev.page !== S.sig.page,
      scroll: !prev || prev.scroll !== S.sig.scroll,
      scale: !prev || prev.scale !== S.sig.scale,
      pill: !prev || prev.pill !== S.sig.pill,
      toast: !prev || prev.toast !== S.sig.toast,
    };
    lastSig = S.sig;
    win.render(S);
  };

  const tick = (at: number) => {
    if (!playing) return;
    const t = Math.min(engine.duration, at - started);
    shown = t;
    draw(engine.seek(t));
    if (playing && t < engine.duration) frame = requestAnimationFrame(tick);
    else playing = false;
  };
  const play = () => {
    if (playing || held) return;
    playing = true;
    started = performance.now();
    frame = requestAnimationFrame(tick);
  };

  if (reduced) {
    /* nothing moves: the finished résumé stands there from the first frame */
    shown = engine.duration;
    draw(engine.seek(engine.duration));
    held = true;
  } else {
    draw(engine.seek(0));
    if (!("IntersectionObserver" in window)) play();
    else {
      watching = new IntersectionObserver(
        (entries) => {
          if (!entries.some((e) => e.isIntersecting && e.intersectionRatio >= 0.2)) return;
          watching?.disconnect();
          watching = null;
          timer = window.setTimeout(play, 350);
        },
        { threshold: [0, 0.2, 0.5] },
      );
      watching.observe(host);
    }
  }

  if (import.meta.env.DEV) {
    window.__merit = {
      duration: engine.duration,
      marks: engine.marks,
      time: () => shown,
      seek(t) {
        held = true;
        playing = false;
        clearTimeout(timer);
        const S = engine.seek(t);
        shown = t;
        draw(S);
        return S;
      },
      replay() {
        held = false;
        playing = false;
        lastSig = null;
        play();
      },
    };
  }

  return () => {
    playing = false;
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    watching?.disconnect();
    resizer.disconnect();
    if (window.__merit) delete window.__merit;
    win.mw.remove();
  };
}
