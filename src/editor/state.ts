import { computed, signal } from "nsh";
import type { Accessor, Signal } from "nsh";
import type { Resume, SectionKey } from "../domain/resume";
import type { LaidOut } from "../layout/compose";
import type { BlockRef } from "../layout/document";
import { analyzePages } from "../layout/pageAnalysis";
import type { PageAnalysis } from "../layout/pageAnalysis";
import { laidOut } from "../layout/use";

export interface Reveal {
  ref: BlockRef;
  nonce: number;
}

export interface EditorState {
  resume: Accessor<Resume>;
  zoom: Signal<Zoom>;
  lit: Signal<BlockRef | null>;
  toFields: Signal<Reveal | null>;
  folded: Signal<Record<string, boolean>>;
  expanded: Signal<Record<string, string>>;
  renaming: Signal<SectionKey | null>;
  addingModule: Signal<boolean>;
  leftWidth: Signal<number | null>;
  leftOpen: Signal<boolean>;
  rightOpen: Signal<boolean>;
  page: Signal<{ current: number; total: number }>;
  laid: Accessor<LaidOut>;
  analysis: Accessor<PageAnalysis>;
  onePageNotice: Signal<{ fingerprint: string; styleKey: string; overflowLines: number; tightened: boolean } | null>;
  sparseDismissed: Signal<boolean>;
  bulletFocus: Signal<{ entryId: string; nonce: number } | null>;
}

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

export function reveal(where: Signal<Reveal | null>, ref: BlockRef): void {
  where.set({ ref, nonce: ++nonces });
}

export const blockOf = (module: string, entryId?: string): BlockRef => (entryId === undefined ? { module } : { module, entryId });
