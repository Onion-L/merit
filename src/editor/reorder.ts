// A section moved by dragging its title. The drag is a pan on the title's
// grip: a floating title follows the pointer, a line marks the place the
// section will take and the section it comes after is ringed, and when the
// pointer lets go the section moves there, in one edit. While the pointer
// rests at the top or the bottom of the list, the list scrolls by itself.
import { signal } from "nsh";
import type { Accessor, PanEvent, ViewRef } from "nsh";
import type { OrderedModule } from "../domain/resume";

/** Where a title is on the page, in its points. */
interface Place {
  module: OrderedModule;
  top: number;
  height: number;
}

/** How near an edge of the list the pointer rests before the list scrolls, in points. */
const EDGE = 36;
/** How far the list scrolls each tick, in points. */
const STEP = 8;
/** How often it scrolls, in milliseconds. */
const TICK = 30;

export interface SectionDrag {
  /** The section being dragged, or `null` when none is. */
  module: Accessor<OrderedModule | null>;
  /** The section the dragged one goes before, as the pointer is: `null` at the end. */
  before: Accessor<OrderedModule | null>;
  /** The section the dragged one comes after, as the pointer is, once that is another than the one it does now: its block is ringed, being the one under the pointer. `null` at the top, or while the section keeps its place. */
  landsAfter: Accessor<OrderedModule | null>;
  /** Whether letting go now moves the section to another place than its own. */
  moves: Accessor<boolean>;
  /** How far down the panel the floating title sits before it follows the pointer. */
  top: Accessor<number>;
  /** How far the floating title has travelled down with the pointer since: it is drawn at `top` and this. */
  travel: Accessor<number>;
  /** What a title's grip takes: the pan that drags its section. */
  grip: (module: OrderedModule) => { onPanStart: (e: PanEvent) => void; onPanEnd: (e: PanEvent) => void };
  /** The pointer moved over the panel, at `pageY` of the page. */
  move: (pageY: number) => void;
  /** The panel's ref: where its edges are. */
  panel: (node: ViewRef) => void;
  /** A title's ref: where it is. */
  title: (module: OrderedModule) => (node: ViewRef) => void;
  /** The list scrolled while a section is dragged. */
  scrolled: () => void;
}

/**
 * The drag of one section at a time, for the panel that shows `order` and moves a section through `move`.
 * `scrollBy` scrolls the list by that many points, down or up.
 */
export function sectionDrag(options: { order: Accessor<OrderedModule[]>; move: (module: OrderedModule, before: OrderedModule | null) => void; scrollBy: (by: number) => void }): SectionDrag {
  const module = signal<OrderedModule | null>(null);
  const before = signal<OrderedModule | null>(null);
  const landsAfter = signal<OrderedModule | null>(null);
  const top = signal(0);
  const travel = signal(0);
  const titles = new Map<OrderedModule, ViewRef>();
  const titleRefs = new Map<OrderedModule, (node: ViewRef) => void>();
  let panel: ViewRef | undefined;
  let places: Place[] = [];
  let panelTop = 0;
  let panelBottom = 0;
  /** Where the pointer last was, as the panel heard it; `null` while it was only heard by the pan. */
  let pointer: number | null = null;
  /** Where the drag began. */
  let origin = 0;
  let clock: 0 | ReturnType<typeof setInterval> = 0;
  // Each drag has a number of its own: what a drag measured is dropped once it is over or another began.
  let drag = 0;

  /** Where the panel's edges and every title are, as they lie now. */
  const measure = async (): Promise<void> => {
    const own = drag;
    const frame = await panel?.measure();
    if (!frame || own !== drag) return;
    const { height } = frame.bounds.size;
    panelTop = frame.pagePosition.y;
    panelBottom = panelTop + height;
    const found = await Promise.all(options.order().map(async (section) => ({ section, frame: await titles.get(section)?.measure() })));
    if (own !== drag) return;
    places = found.flatMap(({ section, frame: at }) => (at ? [{ module: section, top: at.pagePosition.y, height: at.bounds.size.height }] : [])).sort((a, b) => a.top - b.top);
    const under = module();
    const mine = places.find((place) => place.module === under);
    if (under !== null && mine) top.set(mine.top - panelTop);
    follow();
  };

  /** The section that comes after `section` in the list. */
  const after = (section: OrderedModule): OrderedModule | null => {
    const order = options.order();
    return order[order.indexOf(section) + 1] ?? null;
  };

  /**
   * The section the dragged one goes before, from where the pointer is: the first other whose title's middle is
   * below it; at the end, none. Until the titles are measured there is no place but the section's own.
   */
  const placeAt = (pageY: number): OrderedModule | null => {
    const under = module();
    if (places.length === 0 || under === null) return under === null ? null : after(under);
    const over = places.find((place) => place.module !== under && pageY < place.top + place.height / 2);
    return over?.module ?? null;
  };

  /**
   * Where the dragged one lands is said from `place`, the section it goes
   * before: the line is drawn from it, and so is the ring, which goes around
   * the block it comes after. That block may be long, and the line at its end
   * out of sight, where the pointer is not; the ring is where the pointer is.
   */
  const mark = (place: OrderedModule | null): void => {
    before.set(place);
    const under = module();
    const others = options.order().filter((section) => section !== under);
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

  /** The drag of `section` begins where the pointer went down. */
  const begin = (section: OrderedModule) => (e: PanEvent): void => {
    drag += 1;
    pointer = e.origin.y;
    origin = e.origin.y;
    travel.set(0);
    module.set(section);
    mark(after(section));
    void measure();
    clock = setInterval(tick, TICK);
  };

  /** The drag ends where the pan let go: the section takes the place the pointer marked. */
  const end = (e: PanEvent): void => {
    const under = module();
    if (under === null) return;
    clearInterval(clock);
    // Where the pan let go is where the pointer is: the panel hears a mouse as it moves, but not every pointer, nor after it has left the panel.
    const place = placeAt(e.origin.y + e.translation.y);
    const goes = place !== after(under);
    // The drag is over: what it still has to measure is dropped.
    drag += 1;
    module.set(null);
    before.set(null);
    landsAfter.set(null);
    pointer = null;
    places = [];
    if (!e.cancelled && goes) options.move(under, place);
  };

  return {
    module,
    before,
    landsAfter,
    // Letting go moves the section when the place is another than the one after its own.
    moves: () => {
      const under = module();
      return under !== null && before() !== after(under);
    },
    top,
    travel,
    grip: (section) => ({ onPanStart: begin(section), onPanEnd: end }),
    move: (pageY) => {
      if (module() === null) return;
      pointer = pageY;
      travel.set(pageY - origin);
      follow();
    },
    panel: (node) => {
      panel = node;
    },
    title: (section) => {
      const known = titleRefs.get(section);
      if (known) return known;
      const ref = (node: ViewRef) => titles.set(section, node);
      titleRefs.set(section, ref);
      return ref;
    },
    scrolled: () => {
      if (module() === null) return;
      void measure().then(follow);
    },
  };
}
