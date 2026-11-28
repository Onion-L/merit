// The resume as it will print: its pages, at the zoom asked for, with the part
// being edited lit up. The editor asks it to scroll to a part, and it reports
// which page is in front.
import { Scroll, View, computed, effect, signal } from "nsh";
import type { Accessor, ScrollRef } from "nsh";
import type { Resume } from "../domain/resume";
import { layoutResume } from "../layout/compose";
import type { BlockRef } from "../layout/document";
import { A4 } from "../layout/document";
import { fontVersion, measurer } from "../layout/measure";
import { Sheet } from "../layout/render";

/** The zoom: the width of the space there is, or a share of the page's points. */
export type Zoom = "fit" | number;
export const zoomSteps = [0.5, 0.67, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 2] as const;

/** The room around the pages, and between them. */
export const PAGE_INSET = 28;
export const PAGE_GAP = 28;

/** A request to bring a part of the resume into view. */
export interface Reveal {
  ref: BlockRef;
  /** Changes at each request, so that asking for the same part twice asks twice. */
  nonce: number;
}

const sameBlock = (a: BlockRef, b: BlockRef) => a.module === b.module && a.entryId === b.entryId && (a.field === undefined || a.field === b.field);

export interface PreviewProps {
  /** The resume as it is now: followed, so each change shows at once. */
  resume: Accessor<Resume>;
  zoom: Accessor<Zoom>;
  /** The part being edited. */
  lit?: Accessor<BlockRef | null>;
  /** A part to bring into view. */
  reveal?: Accessor<Reveal | null>;
  onBlock?: (ref: BlockRef) => void;
  /** Which page is in front, as the pages scroll. */
  onPage?: (page: number, total: number) => void;
  /** Whether the pages are drawn as the dark app shows them; what is exported stays white. */
  dark?: Accessor<boolean>;
  testID?: string;
}

export function Preview(props: PreviewProps) {
  // Laid out again when the resume changes, and once the app's fonts are all there to measure with.
  const laid = computed(() => {
    void fontVersion();
    return layoutResume(props.resume(), measurer);
  });
  /** The room the pages have: the size of the preview's viewport. */
  const room = signal({ width: 0, height: 0 });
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

  let scroll: ScrollRef | undefined;

  // Brings a part of the resume into view when asked.
  effect(() => {
    const request = props.reveal?.();
    if (!request || !scroll) return;
    const block = laid().document.blocks.find((candidate) => sameBlock(candidate.ref, request.ref));
    if (!block) return;
    scroll.scrollTo({ y: block.page * step() + PAGE_INSET + block.y * scale() - 16, animated: true });
  });

  // Reports the page in front: the one under a line a third of the way down.
  const inFront = (offset: number, height: number) => {
    const total = pages().length;
    if (total === 0) return;
    const at = offset + height / 3 - PAGE_INSET;
    props.onPage?.(Math.min(total, Math.max(1, Math.floor(Math.max(0, at) / step()) + 1)), total);
  };

  return (
    <View
      class="min-h-0 flex-1"
      onLayout={(e) => {
        room.set({ width: e.bounds.size.width, height: e.bounds.size.height });
        inFront(0, e.bounds.size.height);
      }}
    >
    <Scroll
      ref={(node) => (scroll = node)}
      class="flex-1"
      contentClass="items-center"
      onScroll={(e) => inFront(e.offset.y, e.size.height)}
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
