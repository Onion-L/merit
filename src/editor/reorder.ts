// A list moved by dragging an item's grip: a section by its title, a record
// by its row. The drag is a pan on the grip: a floating copy of the item
// follows the pointer, a line marks the place the item will take and the one
// it comes after is ringed, and when the pointer lets go the item moves
// there, in one edit. While the pointer rests at the top or the bottom of the
// list, the list scrolls by itself.
import { signal } from "nsh";
import type { Accessor, PanEvent, ViewRef } from "nsh";

/** Where a dragged item is on the page, in its points. */
interface Place<K extends string> {
  key: K;
  top: number;
  height: number;
}

/** How near an edge of the list the pointer rests before the list scrolls, in points. */
const EDGE = 36;
/** How far the list scrolls each tick, in points. */
const STEP = 8;
/** How often it scrolls, in milliseconds. */
const TICK = 30;

/**
 * Where the line that marks a dragged record's place is drawn for the row `id` of `section`: above the one it goes
 * before, below the last one where it goes to the end, and nowhere in a section the drag is not in — every section's
 * last row is at the end of a list — or beside the place it already has.
 */
export function recordLine(ids: readonly string[], section: string, dragged: string | null, moving: string | null, before: string | null, id: string): "above" | "below" | null {
  if (dragged !== section || moving === null) return null;
  const at = ids.indexOf(moving);
  if (before === (at === -1 ? null : (ids[at + 1] ?? null))) return null;
  if (before === id) return "above";
  return before === null && ids[ids.length - 1] === id && moving !== id ? "below" : null;
}

export interface ListDrag<K extends string> {
  /** The item being dragged, or `null` when none is. */
  key: Accessor<K | null>;
  /** The item the dragged one goes before, as the pointer is: `null` at the end. */
  before: Accessor<K | null>;
  /** The item the dragged one comes after, as the pointer is, once that is another than the one it does now: its box is ringed, being the one under the pointer. `null` at the top, or while the item keeps its place. */
  landsAfter: Accessor<K | null>;
  /** Whether letting go now moves the item to another place than its own. */
  moves: Accessor<boolean>;
  /** How far down the panel the floating copy sits before it follows the pointer. */
  top: Accessor<number>;
  /** How far the floating copy has travelled down with the pointer since: it is drawn at `top` and this. */
  travel: Accessor<number>;
  /** What an item's grip takes: the pan that drags it. */
  grip: (key: K) => { onPanStart: (e: PanEvent) => void; onPanEnd: (e: PanEvent) => void };
  /** The pointer moved over the panel, at `pageY` of the page. */
  move: (pageY: number) => void;
  /** The panel's ref: where its edges are. */
  panel: (node: ViewRef) => void;
  /** An item's ref: where it is. */
  row: (key: K) => (node: ViewRef) => void;
  /** The list scrolled while an item is dragged. */
  scrolled: () => void;
  /** Stops an in-flight drag and its auto-scroll interval without moving anything. */
  cancel: () => void;
}

/**
 * The drag of one item at a time, for the panel that shows `order` and moves an item through `move`.
 * `scrollBy` scrolls the list by that many points, down or up.
 */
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
  /** Where the pointer last was, as the panel heard it; `null` while it was only heard by the pan. */
  let pointer: number | null = null;
  /** Where the drag began. */
  let origin = 0;
  let clock: 0 | ReturnType<typeof setInterval> = 0;
  // Each drag has a number of its own: what a drag measured is dropped once it is over or another began.
  let drag = 0;

  /** Where the panel's edges and every row are, as they lie now. */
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

  /** The item that comes after `item` in the list. */
  const after = (item: K): K | null => {
    const order = options.order();
    return order[order.indexOf(item) + 1] ?? null;
  };

  /**
   * The item the dragged one goes before, from where the pointer is: the first other whose middle is
   * below it; at the end, none. Until the rows are measured there is no place but the item's own.
   */
  const placeAt = (pageY: number): K | null => {
    const under = key();
    if (places.length === 0 || under === null) return under === null ? null : after(under);
    const over = places.find((place) => place.key !== under && pageY < place.top + place.height / 2);
    return over?.key ?? null;
  };

  /**
   * Where the dragged one lands is said from `place`, the item it goes
   * before: the line is drawn from it, and so is the ring, which goes around
   * the item it comes after. That item may be long, and the line at its end
   * out of sight, where the pointer is not; the ring is where the pointer is.
   */
  const mark = (place: K | null): void => {
    before.set(place);
    const under = key();
    const others = options.order().filter((item) => item !== under);
    const moved = under !== null && place !== after(under);
    landsAfter.set(moved ? ((place === null ? others[others.length - 1] : others[others.indexOf(place) - 1]) ?? null) : null);
  };

  /** The place is followed to where the pointer last was. */
  const follow = (): void => {
    if (pointer !== null) mark(placeAt(pointer));
  };

  /** The list scrolls while the pointer rests at one of its edges. */
  const tick = (): void => {
    if (pointer === null || places.length === 0) return;
    if (pointer > panelBottom - EDGE) options.scrollBy(STEP);
    else if (pointer < panelTop + EDGE) options.scrollBy(-STEP);
  };

  /** The drag of `item` begins where the pointer went down. */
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

  /** A pan cancels the grip's press at the start. Only the pan reports where the pointer let go. */
  const end = (e: PanEvent): void => {
    const under = key();
    if (under === null) return;
    clearInterval(clock);
    clock = 0;
    // Pointer moves drive the floating copy. The pan provides the release position even when the last pointer move was missed.
    const place = placeAt(e.origin.y + e.translation.y);
    const goes = place !== after(under);
    // The drag is over: what it still has to measure is dropped.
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
    // Letting go moves the item when the place is another than the one after its own.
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
