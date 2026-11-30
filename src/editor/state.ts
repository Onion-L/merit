// What one open resume's editor keeps to itself while it is open: how its
// panels are set, where its pages are scrolled, and which part of the resume
// is being edited — with the two ways its halves point at that part.
import { signal } from "nsh";
import type { Accessor, Signal } from "nsh";
import type { Resume } from "../domain/resume";
import type { BlockRef } from "../layout/document";
import type { Zoom } from "./Preview";

/** A request to bring a part of the resume into view. */
export interface Reveal {
  ref: BlockRef;
  /** Changes at each request, so that asking for the same part twice asks twice. */
  nonce: number;
}

export interface EditorState {
  resume: Accessor<Resume>;
  /** What the side panel shows: the fields, or the outline. */
  view: Signal<"fields" | "outline">;
  zoom: Signal<Zoom>;
  /** The record whose field has the focus: lit up on the page. */
  lit: Signal<BlockRef | null>;
  /** The page → the fields: bring a record's fields into view. */
  toFields: Signal<Reveal | null>;
  /** The fields or the outline → the page: bring a record's box into view. */
  toPreview: Signal<Reveal | null>;
  /** Which sections are folded, by module. */
  folded: Signal<Record<string, boolean>>;
  /** The record of each list section whose form is open, by module. */
  expanded: Signal<Record<string, string>>;
  /** The width the user gave the fields panel by dragging its handle; none until then. */
  leftWidth: Signal<number | null>;
  /** The panels as overlays (a window too narrow for all three): whether each is open. */
  leftOpen: Signal<boolean>;
  rightOpen: Signal<boolean>;
  page: Signal<{ current: number; total: number }>;
  /** A record's list of points to bring the focus to, and to which point. */
  bulletFocus: Signal<{ entryId: string; index: number; nonce: number } | null>;
}

export function editorState(resume: Accessor<Resume>): EditorState {
  return {
    resume,
    view: signal<"fields" | "outline">("fields"),
    zoom: signal<Zoom>("fit"),
    lit: signal<BlockRef | null>(null),
    toFields: signal<Reveal | null>(null),
    toPreview: signal<Reveal | null>(null),
    folded: signal<Record<string, boolean>>({}),
    expanded: signal<Record<string, string>>({}),
    leftWidth: signal<number | null>(null),
    leftOpen: signal(false),
    rightOpen: signal(false),
    page: signal({ current: 1, total: 1 }),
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

/** Whether two blocks name the same record (a section is not its records). */
export const sameBlock = (a: BlockRef | null | undefined, b: BlockRef): boolean =>
  !!a && a.module === b.module && a.entryId === b.entryId && (a.field === undefined || a.field === b.field);
