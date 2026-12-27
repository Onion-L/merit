import { FIT_SCALE } from "./sizes";
import { analyzePages, DEFAULT_STYLE, DENSITY_PRESETS, layoutResume, ORDERED, TEMPLATE_DEFAULTS } from "./layout";
import type { Density } from "./layout";
import { PORTRAIT, SAMPLE } from "./sample";
import { blockKey, entry } from "./types";
import type { BlockRef, Entry, LaidOut, ListModule, Page, Resume, ResumeStyle, TemplateId } from "./types";

export interface Focus {
  kind: "line" | "rich";
  key: string;
  module?: string;
  entryId?: string;
}

export interface Point {
  x: number;
  y: number;
}

export interface Frame {
  t: number;
  resume: Resume;
  dirty: boolean;
  saving: boolean;
  lit: BlockRef | null;
  litPrev: BlockRef | null;
  litAt: number;
  litP: number;
  focus: Focus | null;
  focusAt: number;
  focusGone: { key: string; at: number } | null;
  lastKeyAt: number;
  caret: boolean;
  open: { id: string; born?: boolean; closing?: boolean; p?: number } | null;
  foldAt: number;
  pointer: (Point & { o: number }) | null;
  pointerFrom: Point | null;
  pointerTo: Point | null;
  pointerAt: number;
  pointerDur: number;
  pointerArc: number;
  pointerTarget: number;
  pointerFadeAt: number;
  pointerFadeFrom: number;
  press: string | null;
  pressAt: number;
  pressHold: number;
  pressGone: { key: string; at: number } | null;
  flash: string | null;
  flashAt: number;
  paint: Record<string, { hp?: number; pp?: number; fp?: number }>;
  scroll: number;
  scrollFrom: number;
  scrollTo: number;
  scrollAt: number;
  scrollDur: number;
  page: Page | null;
  totalPages: number;
  sparseLastPage: boolean;
  blocks: LaidOut["blocks"];
  layoutRev: number;
  edits: number;
  zoom: "fit" | number;
  scale: number;
  tabTitle: string;
  toast: number;
  sig: { head: string; left: string; page: string; insp: string; scroll: string; scale: string; pill: string; status: string; toast: string };
  changed?: { head: boolean; status: boolean; left: boolean; page: boolean; insp: boolean; scroll: boolean; scale: boolean; pill: boolean; toast: boolean };
}

type Step = (S: Frame) => void;

export function meritEngine() {
  const rnd = ((seed) => () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  })(20241206);
  const gauss = () => {
    let u = 0,
      v = 0;
    while (u === 0) u = rnd();
    while (v === 0) v = rnd();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  const bezier = (x1: number, y1: number, x2: number, y2: number) => {
    const cx = 3 * x1,
      bx = 3 * (x2 - x1) - cx,
      ax = 1 - cx - bx,
      cy = 3 * y1,
      by = 3 * (y2 - y1) - cy,
      ay = 1 - cy - by;
    const fx = (u: number) => ((ax * u + bx) * u + cx) * u,
      fy = (u: number) => ((ay * u + by) * u + cy) * u,
      dx = (u: number) => (3 * ax * u + 2 * bx) * u + cx;
    return (t: number) => {
      if (t <= 0) return 0;
      if (t >= 1) return 1;
      let u = t;
      for (let i = 0; i < 8; i++) {
        const d = dx(u);
        if (Math.abs(d) < 1e-6) break;
        u -= (fx(u) - t) / d;
      }
      return fy(u < 0 ? 0 : u > 1 ? 1 : u);
    };
  };
  const easeMove = bezier(0.25, 0.1, 0.25, 1);
  const easeInOut = bezier(0.4, 0, 0.2, 1);
  const easeOut = bezier(0, 0, 0.2, 1);
  const spring = (ms: number) => {
    const t = Math.max(0, ms) / 1000;
    return t > 1.2 ? 1 : 1 - 5 * Math.exp(-12 * t) + 4 * Math.exp(-15 * t);
  };
  const layoutSpring = (ms: number) => {
    const t = Math.max(0, ms) / 1000;
    return t <= 0 ? 0 : t > 1 ? 1 : 1 - Math.exp(-18 * t) * (Math.cos(14 * t) + (18 / 14) * Math.sin(14 * t));
  };
  const TOAST_IN = 400,
    TOAST_HOLD = 4500,
    TOAST_OUT = 260;
  const toastP = (t: number): number => {
    if (t < TOAST_IN) return (1 - Math.exp((-2 * Math.PI * t) / TOAST_IN)) / (1 - Math.exp(-2 * Math.PI));
    if (t < TOAST_HOLD) return 1;
    const u = (t - TOAST_HOLD) / TOAST_OUT;
    return u < 1 ? 1 - Math.pow(u, 3.2) : -1;
  };
  const feedbackP = (t: number, at: number, goneAt: number | undefined): number => {
    if (goneAt !== undefined && t >= goneAt) return (1 - easeOut((t - goneAt) / 100)) * easeOut(Math.min(1, (goneAt - at) / 100));
    return easeOut(Math.min(1, (t - at) / 100));
  };

  type KeyPlace = [hand: number, finger: number, row: number];
  const KEYS: Record<string, KeyPlace> = {};
  "qwertyuiop".split("").forEach((c, i) => (KEYS[c] = [i < 5 ? 0 : 1, [3, 2, 1, 0, 0, 0, 0, 1, 2, 3][i]!, 0]));
  "asdfghjkl".split("").forEach((c, i) => (KEYS[c] = [i < 5 ? 0 : 1, [3, 2, 1, 0, 0, 0, 0, 1, 2][i]!, 1]));
  "zxcvbnm".split("").forEach((c, i) => (KEYS[c] = [0, [3, 2, 1, 0, 0, 0, 0][i]!, 2]));
  "1234567890".split("").forEach((c, i) => (KEYS[c] = [i < 5 ? 0 : 1, [3, 2, 1, 0, 0, 0, 0, 1, 2, 3][i]!, -1]));
  const SYMBOLS: Record<string, KeyPlace> = { "-": [1, 3, 0], "=": [1, 3, 0], "[": [1, 3, 0], "]": [1, 3, 0], ";": [1, 2, 1], "'": [1, 3, 1], ",": [1, 1, 2], ".": [1, 2, 2], "/": [1, 3, 2], "\\": [1, 3, 2] };
  const SHIFTED: Record<string, string> = { "@": "2", "#": "3", "$": "4", "%": "5", "^": "6", "&": "7", "*": "8", "(": "9", ")": "0", "_": "-", "+": "=", "{": "[", "}": "]", ":": ";", '"': "'", "<": ",", ">": ".", "?": "/", "!": "1", "|": "\\", "~": "`" };
  function keyInfo(ch: string): { hand: number; finger: number; row: number; shift: boolean; key: string } {
    if (ch === " ") return { hand: -1, finger: 0, row: 1, shift: false, key: " " };
    let lower = ch,
      shift = false;
    if (SHIFTED[ch]) {
      lower = SHIFTED[ch]!;
      shift = true;
    } else if (ch !== ch.toLowerCase() && ch.toUpperCase() !== ch) {
      lower = ch.toLowerCase();
      shift = true;
    }
    const k = KEYS[lower] ?? SYMBOLS[lower] ?? [1, 3, 0];
    return { hand: k[0], finger: k[1], row: k[2], shift, key: lower };
  }
  function keyDelay(prev: string | null, cur: string, base: number, sigma: number): number {
    let d = base;
    const info = keyInfo(cur);
    if (prev) {
      const p = keyInfo(prev);
      if (info.key === p.key) d += base * 0.8;
      else if (info.hand >= 0 && info.hand === p.hand && info.finger === p.finger) d += base * 0.75;
      else if (info.hand >= 0 && info.hand === p.hand) d += base * 0.15;
      if (info.shift) d += p.shift ? 12 : base * 0.42;
      else if (p.shift) d += base * 0.1;
    }
    if (info.row === -1) d += base * 0.4;
    if (info.finger === 3) d += base * 0.22;
    if (cur === " ") d *= 0.92;
    return d * Math.exp(gauss() * sigma - (sigma * sigma) / 2);
  }

  const UNTITLED = "未命名";
  const UNTITLED_NAME = /^(?:未命名|Untitled)(?:\s+\d+)?$/i;
  const blankResume = (): Resume => ({
    name: UNTITLED,
    template: "classic",
    style: { ...DEFAULT_STYLE },
    basics: { name: "", title: "", email: "", phone: "", location: "", website: "", avatar: null, showAvatar: true, extras: [] },
    summary: [],
    work: [],
    education: [],
    projects: [],
    skills: [],
    certificates: [],
    languages: [],
    sectionOrder: [...ORDERED],
    hidden: [],
    sectionTitles: {},
  });
  const freshState = (): Frame => ({
    t: 0,
    resume: blankResume(),
    dirty: false,
    saving: false,
    lit: null,
    litPrev: null,
    litAt: -1e9,
    litP: 0,
    focus: null,
    focusAt: -1e9,
    focusGone: null,
    lastKeyAt: -1e9,
    caret: false,
    open: null,
    foldAt: -1e9,
    pointer: null,
    pointerFrom: null,
    pointerTo: null,
    pointerAt: -1e9,
    pointerDur: 300,
    pointerArc: 0,
    pointerTarget: 0,
    pointerFadeAt: -1e9,
    pointerFadeFrom: 0,
    press: null,
    pressAt: -1e9,
    pressHold: 0,
    pressGone: null,
    flash: null,
    flashAt: -1e9,
    paint: {},
    scroll: 0,
    scrollFrom: 0,
    scrollTo: 0,
    scrollAt: -1e9,
    scrollDur: 300,
    page: null,
    totalPages: 1,
    sparseLastPage: false,
    blocks: [],
    layoutRev: -1,
    edits: 0,
    zoom: "fit",
    scale: FIT_SCALE,
    tabTitle: "",
    toast: 0,
    sig: { head: "", left: "", page: "", insp: "", scroll: "", scale: "", pill: "", status: "", toast: "" },
  });
  const pointerNow = (S: Frame, t: number): Point => {
    if (!S.pointerTo) return { x: 1010, y: 600 };
    const f = S.pointerFrom ?? S.pointerTo,
      e = easeMove((t - S.pointerAt) / S.pointerDur);
    const dx = S.pointerTo.x - f.x,
      dy = S.pointerTo.y - f.y,
      len = Math.hypot(dx, dy) || 1;
    const arc = S.pointerArc * Math.sin(Math.PI * e);
    return { x: f.x + dx * e - (dy / len) * arc, y: f.y + dy * e + (dx / len) * arc };
  };
  const scrollNow = (S: Frame, t: number): number => S.scrollFrom + (S.scrollTo - S.scrollFrom) * easeMove((t - S.scrollAt) / S.scrollDur);

  const REPLAY = 0.56;
  let speed = 1;
  const steps: { at: number; run: Step }[] = [];
  const marks: { name: string; at: number }[] = [];
  let now = 0;
  const step = (fn: Step) => steps.push({ at: now, run: fn });
  const wait = (ms: number) => (now += Math.round(ms * speed));
  const mark = (name: string) => marks.push({ name, at: now });
  const move = (x: number, y: number, ms: number) => {
    const at = now,
      dur = ms * speed;
    step((S) => {
      S.pointerFrom = pointerNow(S, at);
      S.pointerTo = { x, y };
      S.pointerAt = at;
      S.pointerDur = dur;
      const dx = x - S.pointerFrom.x,
        dy = y - S.pointerFrom.y;
      S.pointerArc = Math.min(42, Math.hypot(dx, dy) * 0.085) * (rnd() < 0.5 ? -1 : 1);
    });
    now += Math.round(ms * speed);
  };
  const showPointer = () => step((S) => { S.pointerFadeAt = now; S.pointerFadeFrom = S.pointerTarget; S.pointerTarget = 1; });
  const hidePointer = () => step((S) => { S.pointerFadeAt = now; S.pointerFadeFrom = S.pointerTarget; S.pointerTarget = 0; });
  const press = (key: string, fire: Step | null, hold = 92, down: Step | null = null) => {
    hold *= speed;
    const at = now;
    step((S) => { S.press = key; S.pressAt = at; S.pressHold = hold; if (down) down(S); });
    now += Math.round(hold);
    step((S) => { S.pressGone = { key, at: now }; S.press = null; });
    if (fire) step(fire);
  };
  const scrollTo = (y: number, ms: number, rest = 0.6) => {
    ms *= speed;
    const at = now;
    step((S) => { S.scrollFrom = scrollNow(S, at); S.scrollTo = y; S.scrollAt = at; S.scrollDur = ms; });
    if (ms) wait(ms * rest);
  };
  const setLit = (ref: BlockRef | null) => (S: Frame) => {
    if ((S.lit ? blockKey(S.lit) : "") === (ref ? blockKey(ref) : "")) return;
    S.litPrev = S.lit;
    S.lit = ref;
    S.litAt = now;
  };
  const setFocus = (focus: Focus) => (S: Frame) => { S.focus = focus; S.focusAt = now; S.lastKeyAt = now; };
  const setBlur = () => (S: Frame) => {
    if (S.focus) S.focusGone = { key: S.focus.key, at: now };
    S.focus = null;
  };
  const keysOf = (segments: (string | { b: number; pause?: number })[]): { ch: string; pause?: number }[] => {
    const out: { ch: string; pause?: number }[] = [];
    for (const seg of segments) {
      if (typeof seg === "string") for (const ch of seg) out.push({ ch });
      else for (let i = 0; i < seg.b; i++) out.push({ ch: "\b", pause: i === 0 ? (seg.pause ?? 240) : 86 });
    }
    return out;
  };
  interface Pace {
    base: number;
    to?: number;
    gamma?: number;
    sigma?: number;
    pause?: Record<number, number>;
    hesitate?: number;
  }
  const type = (apply: (S: Frame, ch: string) => void, segments: (string | { b: number; pause?: number })[], pace: Pace) => {
    const keys = keysOf(segments);
    let prev: string | null = null;
    keys.forEach((k, i) => {
      const u = pace.to === undefined ? 0 : Math.pow(i / Math.max(1, keys.length - 1), pace.gamma ?? 1);
      const base = pace.base + ((pace.to ?? pace.base) - pace.base) * u;
      const scale = base / pace.base;
      let d = k.ch === "\b" ? 118 * scale : keyDelay(prev, k.ch, base, pace.sigma ?? 0.34);
      if (prev && prev !== "\b") {
        if (prev === "." && k.ch !== "\b") d += 290 * scale;
        else if (prev === "," || prev === ":") d += 100 * scale;
        else if (prev === "@" || prev === "/") d += 80 * scale;
        else if (prev === " " && k.ch !== " " && k.ch !== "\b") d += 24 * scale;
      }
      if (k.pause) d += k.pause * scale;
      if (pace.pause?.[i]) d += pace.pause[i]!;
      if (pace.hesitate && scale > 0.8 && rnd() < pace.hesitate) d += 150 + rnd() * 300;
      now += Math.round(d * speed);
      const at = now;
      steps.push({
        at,
        run: (S) => {
          apply(S, k.ch);
          S.edits++;
          S.lastKeyAt = at;
          S.dirty = true;
        },
      });
      if (k.ch !== "\b") prev = k.ch;
    });
  };
  const over = (key: "name" | "title" | "email" | "phone" | "location" | "website") => (S: Frame, ch: string) => {
    const v = S.resume.basics[key];
    S.resume.basics[key] = ch === "\b" ? v.slice(0, -1) : v + ch;
    if (key === "name") {
      const person = S.resume.basics.name.trim();
      const follows = UNTITLED_NAME.test(S.resume.name) || S.resume.name === v.trim();
      S.resume.name = person && follows ? person : S.resume.name;
    }
  };
  const toWork = (key: "company" | "role" | "location") => (S: Frame, ch: string) => {
    const v = S.resume.work[0]![key];
    S.resume.work[0]![key] = ch === "\b" ? v.slice(0, -1) : v + ch;
  };
  const toMonth = (key: "start" | "end") => (S: Frame, ch: string) => {
    const digits = (S.resume.work[0]![key].replace(/[^\d]/g, "") + (ch === "\b" ? "" : ch)).slice(0, ch === "\b" ? -1 : 6);
    S.resume.work[0]![key] = digits.length > 4 ? `${digits.slice(0, 4)}-${digits.slice(4)}` : digits;
  };
  const toSummary = (S: Frame, ch: string) => {
    if (!S.resume.summary.length) S.resume.summary = [{ runs: [{ text: "" }] }];
    const run = S.resume.summary[0]!.runs[0]!;
    run.text = ch === "\b" ? run.text.slice(0, -1) : run.text + ch;
  };
  const toLastPoint = (S: Frame, ch: string) => {
    const run = S.resume.work[0]!.description.at(-1)!.runs[0]!;
    run.text = ch === "\b" ? run.text.slice(0, -1) : run.text + ch;
  };
  const newPoint = (pause: number) => {
    step((S) => { S.resume.work[0]!.description.push({ runs: [{ text: "" }], list: "bullet", level: 0 }); S.lastKeyAt = now; });
    wait(pause);
  };

  const paraText = (para: { runs: { text: string }[] }): string => para.runs.map((run) => run.text).join("");
  const summaryText = paraText(SAMPLE.summary[0]!);
  const bullets = SAMPLE.work[0]!.description.map(paraText);

  wait(560);
  mark("photo");
  showPointer();
  move(244, 118, 540);
  wait(50);
  press("change-avatar-text", null, 110, setBlur());
  wait(370);
  step((S) => { S.resume.basics.avatar = PORTRAIT; S.resume.basics.showAvatar = true; S.dirty = true; S.edits++; });
  wait(270);

  mark("name");
  move(176, 162, 450);
  wait(40);
  press("field-basics-name", null, 90, (S) => { setFocus({ kind: "line", key: "basics.name" })(S); setLit({ module: "basics" })(S); });
  hidePointer();
  wait(210);
  type(over("name"), ["Sam Taylor"], { base: 122, sigma: 0.27, pause: { 4: 210 }, hesitate: 0.02 });
  wait(240);

  mark("title");
  showPointer();
  move(176, 206, 390);
  wait(40);
  press("field-basics-title", null, 84, setFocus({ kind: "line", key: "basics.title" }));
  hidePointer();
  wait(160);
  type(over("title"), ["Product Enginer", { b: 2, pause: 290 }, "eer"], { base: 100, sigma: 0.3, hesitate: 0.03 });
  wait(230);

  mark("email");
  showPointer();
  move(66, 266, 350);
  wait(40);
  press("field-basics-email", null, 84, setFocus({ kind: "line", key: "basics.email" }));
  hidePointer();
  wait(160);
  type(over("email"), ["sam.taylor@example.con", { b: 1, pause: 280 }, "m"], { base: 90, sigma: 0.28, hesitate: 0.025 });
  wait(210);

  mark("phone");
  speed = REPLAY;
  showPointer();
  move(176, 306, 280);
  wait(30);
  press("field-basics-phone", null, 80, setFocus({ kind: "line", key: "basics.phone" }));
  hidePointer();
  wait(110);
  type(over("phone"), ["+1 212 555 0147"], { base: 88, to: 58, pause: { 2: 110, 6: 90, 10: 80 } });
  wait(100);
  mark("location");
  showPointer();
  move(176, 350, 225);
  wait(20);
  press("field-basics-location", null, 74, setFocus({ kind: "line", key: "basics.location" }));
  hidePointer();
  wait(90);
  type(over("location"), ["New York, USA"], { base: 78, to: 54, pause: { 8: 80 } });
  wait(90);
  mark("website");
  showPointer();
  move(66, 410, 215);
  wait(20);
  press("field-basics-website", null, 72, setFocus({ kind: "line", key: "basics.website" }));
  hidePointer();
  wait(90);
  type(over("website"), ["example.com/sam-taylor"], { base: 72, to: 48 });
  wait(140);

  mark("summary");
  showPointer();
  move(150, 574, 235);
  wait(30);
  press("input-summary", null, 80, (S) => { setFocus({ kind: "rich", module: "summary", key: "summary" })(S); setLit({ module: "summary" })(S); });
  hidePointer();
  wait(120);
  {
    const at = summaryText.indexOf("faces");
    const cut = summaryText.indexOf("inter");
    type(toSummary, [summaryText.slice(0, cut) + "interafces", { b: 5, pause: 110 }, "faces" + summaryText.slice(at + 5)], { base: 44, to: 17, gamma: 1.15, sigma: 0.32 });
  }
  wait(170);

  mark("work");
  showPointer();
  scrollTo(68, 260, 0);
  move(128, 656, 410);
  wait(80);
  press("add-work", (S) => {
    S.resume.work.push(entry({ id: "w1", current: false, description: [{ runs: [{ text: "" }], list: "bullet", level: 0 }], _revealAt: now }));
    S.open = { id: "w1", born: true };
    S.edits++;
  }, 110, setBlur());
  wait(230);
  move(150, 715, 260);
  wait(30);
  press("w1.company", null, 78, (S) => { setFocus({ kind: "line", key: "w1.company" })(S); setLit({ module: "work", entryId: "w1" })(S); });
  hidePointer();
  wait(110);
  type(toWork("company"), [SAMPLE.work[0]!.company], { base: 70, to: 58 });
  wait(90);
  showPointer();
  move(150, 773, 195);
  wait(20);
  press("w1.role", null, 70, setFocus({ kind: "line", key: "w1.role" }));
  hidePointer();
  wait(90);
  type(toWork("role"), [SAMPLE.work[0]!.role], { base: 68, to: 56 });
  wait(90);
  showPointer();
  move(150, 837, 195);
  wait(20);
  press("w1.location", null, 70, setFocus({ kind: "line", key: "w1.location" }));
  hidePointer();
  wait(90);
  type(toWork("location"), [SAMPLE.work[0]!.location], { base: 68, to: 54 });
  wait(100);
  showPointer();
  scrollTo(300, 270);
  move(66, 663, 280);
  wait(20);
  press("w1.start", null, 70, setFocus({ kind: "line", key: "w1.start" }));
  hidePointer();
  wait(100);
  type(toMonth("start"), [SAMPLE.work[0]!.start.replace("-", "")], { base: 116, to: 88 });
  wait(150);
  showPointer();
  move(198, 639, 240);
  wait(50);
  press("period-w1-current", (S) => {
    S.resume.work[0]!.current = true;
    S.resume.work[0]!._presentAt = now;
    S.edits++;
  }, 120, setBlur());
  wait(180);
  move(150, 780, 240);
  wait(30);
  press("w1.description", null, 78, setFocus({ kind: "rich", module: "work", entryId: "w1", key: "w1.description" }));
  hidePointer();
  wait(120);
  type(toLastPoint, [bullets[0]!], { base: 58, to: 26, gamma: 1.1, sigma: 0.32, pause: { [bullets[0]!.indexOf(",") + 1]: 70 } });
  wait(180);

  mark("lapse");
  newPoint(80);
  type(toLastPoint, [bullets[1]!], { base: 18, to: 11, sigma: 0.3 });
  newPoint(70);
  type(toLastPoint, [bullets[2]!], { base: 12, to: 8, sigma: 0.3 });
  wait(170);
  showPointer();
  scrollTo(180, 240);
  move(128, 548, 300);
  wait(70);
  press("entry-w1-toggle", (S) => {
    S.open = { id: "w1", closing: true };
    S.foldAt = now;
    setLit(null)(S);
  }, 100, setBlur());
  hidePointer();
  wait(470);
  const rest = [...SAMPLE.work.slice(1), ...SAMPLE.education, ...SAMPLE.certificates, ...SAMPLE.languages];
  const moduleOf = (id: string): ListModule => (id[0] === "w" ? "work" : id[0] === "e" ? "education" : id[0] === "c" ? "certificates" : "languages");
  scrollTo(980, 11 * 150, 0);
  rest.forEach((sample) => {
    const at = now,
      module = moduleOf(sample.id);
    step((S) => {
      (S.resume[module] as Entry[]).push({ ...sample, _revealAt: at });
      S.edits++;
      S.flash = `add-${module}`;
      S.flashAt = at;
    });
    wait(150);
  });
  step((S) => {
    S.resume.skills = SAMPLE.skills;
    S.edits++;
    S.flash = "section-skills";
    S.flashAt = now;
  });
  wait(150);
  wait(250);
  mark("settle");
  scrollTo(0, 720);
  wait(470);

  step((S) => { S.saving = true; });
  wait(680);
  step((S) => { S.saving = false; S.dirty = false; });
  const duration = now + 700;

  function derive(S: Frame) {
    const t = S.t;
    S.tabTitle = S.resume.name;
    S.litP = easeInOut((t - S.litAt) / 200);
    S.toast = toastP(t);
    if (S.open) {
      const p = S.open.born ? 1 : S.open.closing ? 1 - spring(t - S.foldAt) : spring(t - S.foldAt);
      S.open.p = p > 0.999 ? 1 : p < 0.001 ? 0 : p;
      if (S.open.closing && p <= 0.001) S.open = null;
    }
    let presentSig = "",
      revealSig = "";
    for (const e of S.resume.work) {
      const p = e._presentAt === undefined ? (e.current ? 1 : 0) : Math.min(1, easeInOut((t - e._presentAt) / 200));
      e._presentP = p;
      presentSig += p.toFixed(3) + ",";
      revealSig += revealOf(e, t);
    }
    for (const m of ["education", "certificates", "languages"] as const) for (const e of S.resume[m]) revealSig += revealOf(e, t);
    function revealOf(e: Entry, t: number): string {
      const l = e._revealAt === undefined || t - e._revealAt > 520 ? 1 : layoutSpring(t - e._revealAt - 20);
      e._revealL = l;
      e._reveal = e._revealAt === undefined ? 1 : Math.min(1, layoutSpring(t - e._revealAt - 35));
      return l.toFixed(3) + ",";
    }
    const scroll = scrollNow(S, t);
    S.scroll = scroll;
    const pointer = pointerNow(S, t);
    const fade = easeInOut((t - S.pointerFadeAt) / 190);
    S.pointer = { x: pointer.x, y: pointer.y, o: S.pointerFadeFrom + (S.pointerTarget - S.pointerFadeFrom) * fade };
    const paint: Frame["paint"] = {};
    if (S.press || S.pressGone) {
      const key = S.press ?? S.pressGone!.key;
      paint[key] = { pp: feedbackP(t, S.pressAt, S.press ? undefined : S.pressGone!.at) };
    }
    if (S.flash && t - S.flashAt < 200) paint[S.flash] = { pp: feedbackP(t, S.flashAt, S.flashAt + 90) };
    if (S.focus && S.focus.kind === "line" && t - S.focusAt < 150) paint[`fc-${S.focus.key}`] = { fp: easeInOut((t - S.focusAt) / 150) };
    if (S.focusGone) {
      if (t - S.focusGone.at < 150) paint[`fc-${S.focusGone.key}`] = { fp: 1 - easeInOut((t - S.focusGone.at) / 150) };
      else S.focusGone = null;
    }
    S.paint = paint;
    const idle = t - S.lastKeyAt;
    S.caret = S.focus !== null && (idle < 500 || Math.floor((idle - 500) / 500) % 2 === 0);
    if (S.layoutRev !== S.edits) {
      const laid = layoutResume(S.resume);
      const analysis = analyzePages(laid, S.resume.style.margin);
      S.page = laid.pages[0] ?? null;
      S.totalPages = analysis.totalPages;
      S.sparseLastPage = analysis.sparseLastPage;
      S.blocks = laid.blocks;
      S.layoutRev = S.edits;
    }
    S.sig = {
      head: `${S.tabTitle}|${S.dirty}|${S.saving}`,
      left: [S.edits, S.resume.style.fontSize, S.open?.id ?? "", S.open?.p ?? -1, presentSig, revealSig, S.focus?.key ?? "", S.lit ? blockKey(S.lit) : "", S.caret].join(),
      page: [S.edits, S.resume.template, S.resume.style.font, S.resume.style.accent, S.resume.style.fontSize, S.resume.style.lineHeight, S.resume.style.sectionGap, S.resume.style.margin, S.scale > 1, S.litP.toFixed(3), S.litPrev ? blockKey(S.litPrev) : "", S.lit ? blockKey(S.lit) : "", S.open?.p ?? -1, presentSig, revealSig].join(),
      insp: `${S.resume.basics.avatar !== null}|${S.resume.basics.showAvatar}|${S.resume.template}|${S.resume.style.accent}|${S.resume.style.font}|${S.resume.style.fontSize}|${S.resume.style.lineHeight}|${S.resume.style.sectionGap}|${S.resume.style.margin}`,
      scroll: scroll.toFixed(2),
      scale: S.scale.toFixed(4),
      pill: String(S.zoom),
      status: [S.dirty, S.saving, S.totalPages, S.sparseLastPage, Math.floor(t / 28)].join(),
      toast: S.toast.toFixed(3),
    };
  }
  function seek(t: number, override?: { template?: TemplateId; density?: Density; style?: Partial<ResumeStyle>; accent?: string; font?: string; zoom?: "fit" | number; lit?: BlockRef | null }): Frame {
    const S = freshState();
    S.t = t;
    for (let i = 0; i < steps.length && steps[i]!.at <= t; i++) {
      now = steps[i]!.at;
      steps[i]!.run(S);
    }
    if (override?.template) {
      S.resume.template = override.template;
      S.resume.style = { ...S.resume.style, ...TEMPLATE_DEFAULTS[override.template]! };
    }
    if (override?.density) {
      S.resume.style = { ...S.resume.style, ...DENSITY_PRESETS[override.density] };
    }
    if (override?.style) {
      S.resume.style = { ...S.resume.style, ...override.style };
    }
    if (override?.font) {
      S.resume.style.font = override.font;
    }
    if (override?.accent) {
      S.resume.style.accent = override.accent;
    }
    if (override?.zoom !== undefined) {
      S.zoom = override.zoom;
      S.scale = override.zoom === "fit" ? FIT_SCALE : override.zoom;
    }
    if (override?.lit !== undefined) {
      S.lit = override.lit;
      S.litPrev = null;
      S.litAt = -1e9;
    }
    derive(S);
    return S;
  }
  return { seek, duration, steps, marks, easeOut };
}

export type Engine = ReturnType<typeof meritEngine>;
