import { A4 } from "./types";

export const PREVIEW_ROOM = { width: 856, height: 826 };

export const PAGE_INSET = 28;

export const FIT_SCALE = Math.max(0.25, Math.min(1.25, Math.min((PREVIEW_ROOM.width - PAGE_INSET * 2) / A4.width, (PREVIEW_ROOM.height - PAGE_INSET * 2) / A4.height)));
