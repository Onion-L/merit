// The resume as it will print: its pages, at the zoom asked for, with the part
// being edited lit up. It reports which page is in front.
import { Scroll, View, computed, effect, signal } from "nsh";
import type { Accessor } from "nsh";
import type { Resume } from "../domain/resume";
import type { LaidOut } from "../layout/compose";
import type { BlockRef } from "../layout/document";
import { A4 } from "../layout/document";
import { Sheet } from "../layout/render";
import { laidOut } from "../layout/use";
import type { Zoom } from "./state";

/** The shares of the page's points the zoom goes through, in order. */
export const zoomSteps = [0.5, 0.67, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 2] as const;

/** The room around the pages, and between them. */
export const PAGE_INSET = 28;
export const PAGE_GAP = 28;

export interface PreviewProps {
  /** The resume as it is now: followed, so each change shows at once. */
  resume: Accessor<Resume>;
  /** Laid-out document shared with the editor when already computed there. */
  laid?: Accessor<LaidOut>;
  zoom: Accessor<Zoom>;
  /** The part being edited. */
  lit?: Accessor<BlockRef | null>;
  onBlock?: (ref: BlockRef) => void;
  /** Which page is in front, as the pages scroll. */
  onPage?: (page: number, total: number) => void;
  /** Whether the pages are drawn as the dark app shows them; what is exported stays white. */
  dark?: Accessor<boolean>;
  testID?: string;
}

export function Preview(props: PreviewProps) {
  // Laid out again when the resume changes, and once the app's fonts are all there to measure with.
  const laid = props.laid ?? laidOut(props.resume);
  /** The room the pages have: the size of the preview's viewport. */
  const room = signal({ width: 0, height: 0 });
  const scrolled = signal(0);
  const pages = () => laid().document.pages;
  const scale = computed(() => {
    const zoom = props.zoom();
    if (zoom !== "fit") return zoom;
    // A whole page in view at once, as large as the room allows: by its width or by its height, whichever binds.
    const { width, height } = room();
    const fit = Math.min((width - PAGE_INSET * 2) / A4.width, (height - PAGE_INSET * 2) / A4.height);
    return Math.max(0.25, Math.min(1.25, fit));
  });
  const step = () => A4.height * scale() + PAGE_GAP;

  // Reports the page in front: the one under a line a third of the way down.
  const inFront = (offset: number, height: number) => {
    const total = pages().length;
    if (total === 0) return;
    const at = offset + height / 3 - PAGE_INSET;
    props.onPage?.(Math.min(total, Math.max(1, Math.floor(Math.max(0, at) / step()) + 1)), total);
  };

  // Update the indicator as soon as pagination or zoom scale changes, without waiting for scroll.
  effect(() => {
    void pages();
    void scale();
    inFront(scrolled(), room().height);
  });

  return (
    <View
      class="min-h-0 flex-1"
      onLayout={(e) => {
        room.set({ width: e.bounds.size.width, height: e.bounds.size.height });
        inFront(scrolled(), e.bounds.size.height);
      }}
    >
    <Scroll
      class="flex-1"
      contentClass="items-center"
      onScroll={(e) => {
        scrolled.set(e.offset.y);
        inFront(e.offset.y, e.size.height);
      }}
      testID={props.testID}
    >
      <View
        class="flex-col items-center"
        style={{ paddingTop: PAGE_INSET, paddingBottom: PAGE_INSET, gap: PAGE_GAP }}
        testID="preview-pages"
      >
        <Each of={pages()} key={(page) => page.index}>
          {(page) => (
            <View class="shadow-sheet" testID={`sheet-${page()!.index}`}>
              <Sheet page={page()!} scale={scale()} dark={props.dark?.() === true} blocks={laid().document.blocks} lit={props.lit?.() ?? null} onBlock={props.onBlock} />
            </View>
          )}
        </Each>
      </View>
    </Scroll>
    </View>
  );
}
