# layout

The typesetting engine: a résumé in, A4 pages out, as a `Document` of items at exact places. The preview, the PNG export and the PDF all draw that one `Document` (D3), which is what keeps them the same. Starts at `src/layout/compose.ts` (`layoutResume`).

A résumé passes through four stages. This document follows that order: measuring, lines and pages, the templates, and a page drawn.

## Rules of the module

- **One `Document` for everything.** `layoutResume(resume, measurer)` returns `{ document }`. Nothing downstream lays text out again; it draws `document.pages[i].items`.
- **Everything is in points.** A4 is 595.276 × 841.89. A style's numbers are points, with no conversion.
- **The page's colors are the print's** (`paper` in `src/layout/document.ts`). A dark page is a screen's remapping, never a change to the items (D4).

## Measuring text (`measure.ts`)

The `Measurer` (one shared instance, `measurer`), `fontVersion`, `settleFonts` and `baselineOf`.

- **Text is measured by the platform's own text engine**, through an `OffscreenCanvas` 2D context. The engine that will draw the line is the one that says how wide it is, so there is no table of character widths to keep in step with the fonts.
- **Use the shared `measurer`.** It remembers each answer by face and text; laying a résumé out asks for the same words many times over.
- **Measuring starts over when the app's font is there.** `settleFonts()` waits until Inter measures as Inter (a probe of known text against a known width), then the measurer starts over with a new context (`forget()`) and bumps `fontVersion`; whatever was laid out is laid out again (L2).
- **Where no text engine answers, an estimate stands in** (`estimate`): close enough to lay a page out, never to be trusted as what will be shown. `Measurer.exact` says which is at work.
- **Ascent and descent come from the engine where it gives them, else from the font's own table** (`fonts` in `src/domain/resume.ts`). The web's engine gives neither.

## Lines and pages (`flow.ts`, `paginate.ts`)

`Flow`, `Group` and `wrap` break the text and gather it. `paginate` cuts a column into pages. The [layout tests](../../src/layout/compose.test.ts) specify page cuts, template order, the résumé language and how rich text is placed.

- **A line breaks at a word's end, or between characters for Chinese, Japanese kana and Korean.** `TOKEN` makes one Han, kana or hangul character a token, and a Latin word with its inner punctuation one token.
- **A line never starts with a closing mark or ends with an opening one** (`NO_START`, `NO_END`: CJK punctuation, quotes, brackets, dashes).
- **A line is as tall as its tallest text**: the column's line height for the body's size, scaled once for a paragraph's own size (L3).
- **Content is gathered into clusters**, and a cluster says two things: `keepWithNext` (a title needs what it titles on the same page) and `breakable` (a list or a long paragraph may be cut between its lines).

## Templates and pages (`compose.ts`)

- **A template is a look and a way of filling columns.** `classic` is one column with ruled headings and a hairline under the head; `serif` is centered serif type with a rule at either side of a heading; `twocolumn` lays what the person knows beside what they did, on a tinted band; `swiss` sets bold headings under an accent rule; `minimal` is light type with quiet headings and a hairline between records; `timeline` runs a rail with an accent dot down the work, education and project records. Each one-column look is a `Look` in `looks`.
- **Rich text is drawn through `richRuns`** (D21). On the page and in the PDF, links are underlined and can be opened. `summary` draws a paragraph per block. `points` draws a bullet for list blocks and a paragraph for other blocks. The layout tests cover the marks, the nested indent and spaces between runs.
- **Each section, record and field is a `BlockRef`** (`blockKey(ref)`), and the `PlacedBlock`s in `document.blocks` say which page each is on and where, and what each is called to assistive technology when it is pressed (`entryTitle`, else the section's title). The block lit on the page and press-to-edit read these.

### Adding a template

It touches, in one change: `TemplateId` and `templateIds` in `src/domain/resume.ts`, and `templateDefaults` there; the keys `template.<name>.name` and `.description` in both dictionaries and `templateMessages` in `src/i18n/index.ts`; the `Look` in `looks` here, chosen in `oneColumn`; the gallery in `src/dev/gallery.tsx`; and the tests that loop over templates (`src/layout/compose.test.ts`, `src/platform/pdf.test.ts`).

## A page drawn (`render.tsx`, `paint.ts`, `use.ts`)

`Sheet` draws a page on screen; `paintPage` and `pageToPng` paint it for the PNG export; `laidOut` is the hook the screens use.

- **Both draw the `Document`'s items as they are placed**: a text at its `x`, `y`, `width` and `height`; a rule or a fill with its `radius`; an image clipped to its corners. Neither moves anything. The PDF writer (`platform.md`) is the third that draws them.
- **`sameBlock` and `luminance` live in `document.ts`**, beside `BlockRef` and the paper's colors: the one way two blocks are compared, and the one way a color's lightness is measured, for the page's accent and for the dark remap.
- **Items are read through accessors, never once in a component's body.** `Shape`, `Writing` and `Portrait` take `() => item` and read it in their JSX. A page that read its items once never changed after an edit (L1).
- **Dark paper is a remap at draw time.** `Sheet` takes `dark` and passes each color through `screenColor`. The items keep the print's colors, and so do the PNG and the PDF (D4).
- **A block can be pressed** (`onBlock(ref)`) and the one being edited is tinted (`lit`). Linked text opens through `openUrl`.
- **`laidOut(resume)`** (`use.ts`) is a `computed` that reads `fontVersion()`, so pages are laid out again when the fonts arrive. The library's thumbnails, the inspector's template previews and the template chooser go through it. The editor's preview keeps an equal of its own in `src/editor/Preview.tsx`.

## Breaks when

- Something measures with a context of its own before the fonts are loaded: it keeps measuring in the font that stood in (L2).
- A font family is offered for the page without its `ascent` and `descent` in `fonts`.
- A width is computed from the estimate and kept: the page is laid out twice, to two different answers.
- A new kind of block is added without saying `keepWithNext` and `breakable`: the paginator decides for it, and headings are left alone at the bottom of a page.
- A change is tried on one template only. The tests in `src/layout/compose.test.ts` run per template: overflow, overlap, page cuts and lost words.
- A new item kind is added to `Item` and drawn by one painter only.
- A color is remapped in `paint.ts`: the PNG export turns dark.
- Something positions a page's content with logic of its own instead of the items' coordinates: the preview and the exports drift apart.
- A new mark is added to a breakable cluster without saying which line it belongs to: a dot that is not within a line's span, or a rule that runs past the lines under it, is cut from them.

## When to update

- The probe text, the waiting timeout or what the `Measurer` remembers changes.
- The token rules, the number of kept lines, what a title gathers under it, or what a cluster can declare changes.
- A weight is set on a run that the fonts have no file for, or a rich text's block is cut into runs by hand.
- A block type gains or loses the right to be cut.
- A template is added, removed or restyled; the contrast rule or the block keys change; the order the sections come in changes, or which column of a template takes which, or what a page leaves out.
- `Item` gains a kind or a field; the dark remap changes; a sheet gains a way to be interacted with.
