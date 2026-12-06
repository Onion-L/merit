# layout

The typesetting engine: a résumé in, A4 pages out, as a `Document` of items at exact places. The preview, the PNG export and the PDF all draw that one `Document` (D3), which is what keeps them the same. Starts at `src/layout/compose.ts` (`layoutResume`).

A résumé passes through four stages. This document follows that order: measuring, lines and pages, the templates, and a page drawn.

## Rules of the module

- **One `Document` for everything.** `layoutResume(resume, measurer)` returns `{ document }`. Nothing downstream lays text out again; it draws `document.pages[i].items`.
- **Everything is in points.** A4 is 595.276 × 841.89. A style's numbers are points, with no conversion.
- **Hidden and empty sections, and empty records, never reach a page.** `section` asks `showsSection` before it draws a section; what it draws of a section that holds records is what `isEntryEmpty` keeps.
- **The page's colors are the print's** (`paper` in `src/layout/document.ts`). A dark page is a screen's remapping, never a change to the items (D4).
- **The résumé's own language decides its dates and its section titles** (`txIn`, `sectionTitleIn`), not the UI's; a title the user gave a section is printed as written, whatever the language.

## Measuring text (`measure.ts`)

The `Measurer` (one shared instance, `measurer`), `fontVersion`, `settleFonts` and `baselineOf`.

- **Text is measured by the platform's own text engine**, through an `OffscreenCanvas` 2D context. The engine that will draw the line is the one that says how wide it is, so there is no table of character widths to keep in step with the fonts.
- **Use the shared `measurer`.** It remembers each answer by face and text; laying a résumé out asks for the same words many times over.
- **Measuring starts over when the app's font is there.** `settleFonts()` waits until Inter measures as Inter (a probe of known text against a known width), then the measurer starts over with a new context (`forget()`) and bumps `fontVersion`; whatever was laid out is laid out again (L2).
- **Where no text engine answers, an estimate stands in** (`estimate`): close enough to lay a page out, never to be trusted as what will be shown. `Measurer.exact` says which is at work.
- **Ascent and descent come from the engine where it gives them, else from the font's own table** (`fonts` in `src/domain/resume.ts`). The web's engine gives neither.

## Lines and pages (`flow.ts`, `paginate.ts`)

`Flow`, `Group` and `wrap` break the text and gather it; `paginate` cuts a column into pages.

- **A line breaks at a word's end, or between characters for Chinese, Japanese kana and Korean.** `TOKEN` makes one Han, kana or hangul character a token, and a Latin word with its inner punctuation one token.
- **A line never starts with a closing mark or ends with an opening one** (`NO_START`, `NO_END`: CJK punctuation, quotes, brackets, dashes).
- **Each token is measured in the face of its run.** A paragraph's runs may differ in weight (`Run.weight`): what is set in bold is measured as wide as the bold face is, so a line breaks where the bold words end and not where the plain ones would.
- **A line is as tall as its tallest text**: the column's line height for the body's size, scaled once for a paragraph's own size (L3).
- **Content is gathered into clusters**, and a cluster says two things: `keepWithNext` (a title needs what it titles on the same page) and `breakable` (a list or a long paragraph may be cut between its lines).
- **A page cut follows `paginate`.** A cluster that does not fit moves whole to the next page unless it is breakable. A title takes the first lines of what it titles with it, following the `keepWithNext` chain, and goes on gathering lines until `KEPT` stand under it: a one-line record (a school and its degree) does not leave it at the foot of a page. A cut never leaves one line alone at either edge (`KEPT` is 2). A cluster's `top` is dropped when the cluster starts a page.
- **What a cut leaves for the next page starts that page where the cluster started the one before.** The rest of a cut cluster is measured from its own first line (`from` in `paginate`), never from the cluster's top: a list cut at a page's foot goes on at the next page's margin, and none of it falls off the page (L20).
- **A mark that runs down a record's lines is cut with them.** The timeline's rail (`railed`) is one rule beside the whole record; at a cut each side keeps its own length of it, and the dot at the record's head goes with its line.
- **Lists of single lines (skills, languages, certificates) are one cluster**, so a heading is never left with one line at a page's edge.

## Templates and pages (`compose.ts`)

- **A template is a look and a way of filling columns.** `classic` is one column with ruled headings and a hairline under the head; `serif` is centered serif type with a rule at either side of a heading; `twocolumn` lays what the person knows beside what they did, on a tinted band; `swiss` sets bold headings under an accent rule; `minimal` is light type with quiet headings and a hairline between records; `timeline` runs a rail with an accent dot down the work, education and project records. Each one-column look is a `Look` in `looks`.
- **Every template draws every section the résumé shows, in the résumé's order** (`sectionOrderOf`), each through `section`: the one place that leaves out what is hidden or has nothing in it, then draws the section after its heading (`recordSections`, `summary`). A template changes the look, never what is on the page.
- **A rich text is set as its words are made** (`richRuns`, D21): what is bold in the bold face (`BOLD` is 700), what is italic slanted, a link under a line and open from the page and from the PDF, a run's own underline too. The summary is a paragraph for each of its blocks (`summary`). A record's points (`points`) are a line under the template's mark for each block that is a point, a paragraph for each that is not one, a deeper point standing twelve points further in (`point`, `level`), and nothing for a block with no word in it. A run of nothing but space is kept (L50).
- **In the two-column template the order holds in each column on its own.** The sections in `beside` (skills, languages, certificates) keep to the side column wherever the user put them, and the others to the main one; each column lists its own sections in the résumé's order. The name and the title open the main column, written before the loop over the sections: the head is always first.
- **Each section, record and field is a `BlockRef`** (`blockKey(ref)`), and the `PlacedBlock`s in `document.blocks` say which page each is on and where, and what each is called to assistive technology when it is pressed (`entryTitle`, else the section's title). The block lit on the page and press-to-edit read these.
- **An accent too light to read on paper is darkened** until it stands from the paper (`readableAccent`, 4.5:1 or better). One that already reads is kept as the user wrote it. The dark preview lifts it back (`screenColor`).
- **Section titles are what the résumé calls them** (`Kit.sectionName`): the user's name where there is one, else the section's own in the résumé's language; and its dates follow that language too.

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
- An accent that is not `#rrggbb` reaches `readableAccent`: it comes back as the ink color.
- A new item kind is added to `Item` and drawn by one painter only.
- A color is remapped in `paint.ts`: the PNG export turns dark.
- Something positions a page's content with logic of its own instead of the items' coordinates: the preview and the exports drift apart.
- A cut is measured from the cluster's top: the rest of a record goes on lower down the next page, and then off it.
- A new mark is added to a breakable cluster without saying which line it belongs to: a dot that is not within a line's span, or a rule that runs past the lines under it, is cut from them.
- A section is drawn from somewhere else than `section`: what the résumé hides is printed there, as the two-column side column once printed the languages.
- The name stands under a column's sections: what writes it comes after the loop over them (L38).
- A text that can be bold in part is drawn as one run, or its bold is measured in the body's weight: a line runs past the margin, or breaks before it should.
- The runs of a rich text's block are made by anything but `richRuns`, or a block is left out by its runs one at a time and not as a whole: a mark is lost on the page, or the room between two words with it (L50).

## When to update

- The probe text, the waiting timeout or what the `Measurer` remembers changes.
- The token rules, the number of kept lines, what a title gathers under it, or what a cluster can declare changes.
- A weight is set on a run that the fonts have no file for, or a rich text's block is cut into runs by hand.
- A block type gains or loses the right to be cut.
- A template is added, removed or restyled; the contrast rule or the block keys change; the order the sections come in changes, or which column of a template takes which, or what a page leaves out.
- `Item` gains a kind or a field; the dark remap changes; a sheet gains a way to be interacted with.
