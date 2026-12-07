/* The preview's room in the window's design space, and the zoom that fits a whole page in it. The room is the page
   column of the 1440×900 window: under its 48-point header and above its 26-point status bar, beside the two panels. */

import { A4 } from "./types";

/** The preview's viewport, in points. */
export const PREVIEW_ROOM = { width: 856, height: 826 };

/** The room the app leaves around the pages. */
export const PAGE_INSET = 28;

/** The zoom that fits a whole page in view at once, as large as the room allows: by its width or by its height, whichever binds, kept between a quarter and 125%. */
export const FIT_SCALE = Math.max(0.25, Math.min(1.25, Math.min((PREVIEW_ROOM.width - PAGE_INSET * 2) / A4.width, (PREVIEW_ROOM.height - PAGE_INSET * 2) / A4.height)));
