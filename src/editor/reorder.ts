import { signal } from "nsh";
import type { Accessor, PanEvent, ViewRef } from "nsh";

interface Place<K extends string> {
  key: K;
  top: number;
  height: number;
}

const EDGE = 36;
const STEP = 8;
const TICK = 30;

export function recordLine(ids: readonly string[], section: string, dragged: string | null, moving: string | null, before: string | null, id: string): "above" | "below" | null {
  if (dragged !== section || moving === null) return null;
  const at = ids.indexOf(moving);
  if (before === (at === -1 ? null : (ids[at + 1] ?? null))) return null;
  if (before === id) return "above";
  return before === null && ids[ids.length - 1] === id && moving !== id ? "below" : null;
}

export interface ListDrag<K extends string> {
  key: Accessor<K | null>;
  before: Accessor<K | null>;
  landsAfter: Accessor<K | null>;
  moves: Accessor<boolean>;
  top: Accessor<number>;
  travel: Accessor<number>;
  grip: (key: K) => { onPanStart: (e: PanEvent) => void; onPanEnd: (e: PanEvent) => void };
  move: (pageY: number) => void;
  panel: (node: ViewRef) => void;
  row: (key: K) => (node: ViewRef) => void;
  scrolled: () => void;
  cancel: () => void;
}

export function listDrag<K extends string>(options: { order: Accessor<K[]>; move: (key: K, before: K | null) => void; scrollBy: (by: number) => void }): ListDrag<K> {
  const key = signal<K | null>(null);
  const before = signal<K | null>(null);
  const landsAfter = signal<K | null>(null);
  const top = signal(0);
  const travel = signal(0);
  const rows = new Map<K, ViewRef>();
  const rowRefs = new Map<K, (node: ViewRef) => void>();
  let panel: ViewRef | undefined;
  let places: Place<K>[] = [];
  let panelTop = 0;
  let panelBottom = 0;
  let pointer: number | null = null;
  let origin = 0;
  let clock: 0 | ReturnType<typeof setInterval> = 0;
  let drag = 0;

  const measure = async (): Promise<void> => {
    const own = drag;
    const frame = await panel?.measure();
    if (!frame || own !== drag) return;
    const { height } = frame.bounds.size;
    panelTop = frame.pagePosition.y;
    panelBottom = panelTop + height;
    const found = await Promise.all(options.order().map(async (item) => ({ key: item, frame: await rows.get(item)?.measure() })));
    if (own !== drag) return;
    places = found.flatMap(({ key: item, frame: at }) => (at ? [{ key: item, top: at.pagePosition.y, height: at.bounds.size.height }] : [])).sort((a, b) => a.top - b.top);
    const under = key();
    const mine = places.find((place) => place.key === under);
    if (under !== null && mine) top.set(mine.top - panelTop);
    follow();
  };

  const after = (item: K): K | null => {
    const order = options.order();
    return order[order.indexOf(item) + 1] ?? null;
  };

  const placeAt = (pageY: number): K | null => {
    const under = key();
    if (places.length === 0 || under === null) return under === null ? null : after(under);
    const over = places.find((place) => place.key !== under && pageY < place.top + place.height / 2);
    return over?.key ?? null;
  };

  const mark = (place: K | null): void => {
    before.set(place);
    const under = key();
    const others = options.order().filter((item) => item !== under);
    const moved = under !== null && place !== after(under);
    landsAfter.set(moved ? ((place === null ? others[others.length - 1] : others[others.indexOf(place) - 1]) ?? null) : null);
  };

  const follow = (): void => {
    if (pointer !== null) mark(placeAt(pointer));
  };

  const tick = (): void => {
    if (pointer === null || places.length === 0) return;
    if (pointer > panelBottom - EDGE) options.scrollBy(STEP);
    else if (pointer < panelTop + EDGE) options.scrollBy(-STEP);
  };

  const begin = (item: K) => (e: PanEvent): void => {
    drag += 1;
    pointer = e.origin.y;
    origin = e.origin.y;
    travel.set(0);
    key.set(item);
    mark(after(item));
    void measure();
    clock = setInterval(tick, TICK);
  };

  const end = (e: PanEvent): void => {
    const under = key();
    if (under === null) return;
    clearInterval(clock);
    clock = 0;
    const place = placeAt(e.origin.y + e.translation.y);
    const goes = place !== after(under);
    drag += 1;
    key.set(null);
    before.set(null);
    landsAfter.set(null);
    pointer = null;
    places = [];
    if (!e.cancelled && goes) options.move(under, place);
  };

  return {
    key,
    before,
    landsAfter,
    moves: () => {
      const under = key();
      return under !== null && before() !== after(under);
    },
    top,
    travel,
    grip: (item) => ({ onPanStart: begin(item), onPanEnd: end }),
    move: (pageY) => {
      if (key() === null) return;
      pointer = pageY;
      travel.set(pageY - origin);
      follow();
    },
    panel: (node) => {
      panel = node;
    },
    row: (item) => {
      const known = rowRefs.get(item);
      if (known) return known;
      const ref = (node: ViewRef) => rows.set(item, node);
      rowRefs.set(item, ref);
      return ref;
    },
    scrolled: () => {
      if (key() === null) return;
      void measure().then(follow);
    },
    cancel: () => {
      clearInterval(clock);
      clock = 0;
      drag += 1;
      key.set(null);
      before.set(null);
      landsAfter.set(null);
      pointer = null;
      places = [];
      travel.set(0);
    },
  };
}
