// What one open resume's editor keeps to itself while it is open: how its
// panels are set, where its pages are scrolled, and which part of the resume
// is being edited — with the two ways its halves point at that part.
import { computed, signal } from "nsh";
import type { Accessor, Signal } from "nsh";
import type { Resume, SectionKey } from "../domain/resume";
import type { LaidOut } from "../layout/compose";
import type { BlockRef } from "../layout/document";
import { analyzePages } from "../layout/pageAnalysis";
import type { PageAnalysis } from "../layout/pageAnalysis";
import { laidOut } from "../layout/use";

/** A request to bring a part of the resume into view. */
export interface Reveal {
  ref: BlockRef;
  /** Changes at each request, so that asking for the same part twice asks twice. */
  nonce: number;
}

export interface EditorState {
  resume: Accessor<Resume>;
  /** The pages' scale: fitted to the room, or a share of the page's points. */
  zoom: Signal<Zoom>;
  /** The record whose field has the focus: lit up on the page. */
  lit: Signal<BlockRef | null>;
  /** The page → the fields: bring a record's fields into view. */
  toFields: Signal<Reveal | null>;
  /** Which sections are folded, by module. */
  folded: Signal<Record<string, boolean>>;
  /** The record of each list section whose form is open, by module. */
  expanded: Signal<Record<string, string>>;
  /** The section whose name is being written, if any: a module of the user's own among the built-ins. */
  renaming: Signal<SectionKey | null>;
  /** Whether the dialog that makes a module of the user's own is open, so that it survives the panel's remounting. */
  addingModule: Signal<boolean>;
  /** The width the user gave the fields panel by dragging its handle; none until then. */
  leftWidth: Signal<number | null>;
  /** The panels as overlays (a window too narrow for all three): whether each is open. */
  leftOpen: Signal<boolean>;
  rightOpen: Signal<boolean>;
  page: Signal<{ current: number; total: number }>;
  /** Laid-out A4 pages and page fill analysis shared between preview, status bar, and inspector. */
  laid: Accessor<LaidOut>;
  analysis: Accessor<PageAnalysis>;
  /** Notice shown in the preview banner when a one-page attempt hit readable limits without fitting completely. */
  onePageNotice: Signal<{ fingerprint: string; styleKey: string; overflowLines: number; tightened: boolean } | null>;
  /** Whether the user dismissed the sparse second-page notice while remaining in the sparse state. */
  sparseDismissed: Signal<boolean>;
  /** A record's points to bring the focus to. */
  bulletFocus: Signal<{ entryId: string; nonce: number } | null>;
}

/** The zoom: the width of the space there is, or a share of the page's points. */
export type Zoom = "fit" | number;

export function editorState(resume: Accessor<Resume>): EditorState {
  const laid = laidOut(resume);
  const analysis = computed(() => analyzePages(laid().document, resume().style.margin));
  return {
    resume,
    zoom: signal<Zoom>("fit"),
    lit: signal<BlockRef | null>(null),
    toFields: signal<Reveal | null>(null),
    folded: signal<Record<string, boolean>>({}),
    expanded: signal<Record<string, string>>({}),
    renaming: signal<SectionKey | null>(null),
    addingModule: signal(false),
    leftWidth: signal<number | null>(null),
    leftOpen: signal(false),
    rightOpen: signal(false),
    page: signal({ current: 1, total: 1 }),
    laid,
    analysis,
    onePageNotice: signal<{ fingerprint: string; styleKey: string; overflowLines: number; tightened: boolean } | null>(null),
    sparseDismissed: signal(false),
    bulletFocus: signal(null),
  };
}

let nonces = 0;

/** Asks for a part to be brought into view. */
export function reveal(where: Signal<Reveal | null>, ref: BlockRef): void {
  where.set({ ref, nonce: ++nonces });
}

/** The block of a record: a section, or one record of it. */
export const blockOf = (module: string, entryId?: string): BlockRef => (entryId === undefined ? { module } : { module, entryId });
