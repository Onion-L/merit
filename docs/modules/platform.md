# platform

The edge of the app: where files come in and go out, and the page that stands between the app and the browser. It is the only folder that writes files, offers the share sheet or calls the host. Starts at `src/platform/exports.ts` for the way out, and `src/platform/importer.tsx` for the way in.

## Rules of the module

- **Nothing leaves the device** (REQ-18). A file reaches the user by being written to the app's own folder or handed to the page for a download, and goes nowhere else. The one `fetch` in the folder loads a font file bundled with the app. There is no other network use, and none is added.
- **What comes in is untrusted.** Every parser here reads bytes a stranger wrote. It checks its bounds, and it fails with a `DataError` (the kinds are in `resume.md`), never with a hang or a crash.
- **Nothing already there changes on a failure.** A failed import leaves the library as it was (REQ-13); a failed export leaves the résumé as it was (REQ-19). Each says what went wrong.
- **A file the app makes is a `MadeFile`** (`files.ts`): a name, a type, bytes. Every format produces these from one place, `makeExport`.

## The PDF writer (`pdf.ts`, `pdfFonts.ts`, `truetype.ts`, `kerning.ts`, `png.ts`)

`exportPdf` is in `pdf.ts`. `pdfFonts.ts` says which font sets each character, `truetype.ts` reads a font and cuts it down, `kerning.ts` reads the GPOS pair positioning, and `png.ts` reads a canvas image back into pixels.

- **The pages are the preview's pages**: the same `Document` items at the same places (D2, D3). The writer places every page first, then writes each font and each picture once, after all of them are known.
- **Every text is set in the app's own fonts, embedded with only the glyphs used.** The pages then read the same on every machine. The files are `assets/fonts/pdf/*.ttf.z`, compressed with zlib, read once and kept.
- **System fonts stand in with Inter.** Georgia takes Gelasio and Times takes Tinos. `system-ui`, Helvetica and Avenir are the machine's and not the app's to give away, so Inter stands in as the closest. A PDF set in one of those has another face than the preview, and the widths the preview measured.
- **The text can be found, copied and read by the systems that sort applications.** Each glyph keeps its way back to its character (Identity-H encoding and a ToUnicode table). This is a requirement (REQ-14), not a nicety.
- **Kerning is written into the glyph positions**, because a PDF viewer does not apply a font's pair positioning to an embedded font. The subset font leaves out the tables a viewer would not read anyway.
- **A character the chosen font lacks is tried in the next**: its own family, then Inter, then Noto Sans SC (Chinese, kana and the full-width forms). One that no font of the app has is drawn as a picture of what the preview shows: right on the page, but not selectable.
- **There are no italic files.** An italic is a twelve-degree slant. The weights are 400, 500, 600 and 700; text set bolder than its file is stroked as well as filled.
- **`exportPdf` rejects** when a font could not be read or a picture could not be drawn. It does not write a page with a hole in it.

## Import (`importer.tsx`, `office.ts`, `markdown.ts`)

`importer.tsx` holds the dialog, `importDocument` and `importBytes`; `office.ts` holds `readZip`, `docxToMarkdown` and `pdfToMarkdown`; the reading half of `markdown.ts` holds `parseMarkdown` and `assertReadable`. `parseBackup` is in `src/domain/backup.ts`.

- **Everything becomes Markdown first, then a résumé.** A PDF is read through its fonts' `ToUnicode` tables and a DOCX through its `word/document.xml`; both come out as Markdown, and one reader (`parseMarkdown`) maps the headings to the fixed modules. There is one mapping to keep in step with the requirements, for every format.
- **A PDF is read as its objects say, however a generator wrote them.** Objects packed in a compressed object stream (`/Type /ObjStm`, PDF 1.5 and later) are unpacked; a dictionary may wrap across lines; text drawn inside a form XObject is read with the fonts of the page that draws it. A line is where the text sits down the page, not where an object ends: a move along a line (`Td` with no drop) does not end it, runs drawn at the same height are one line, and runs with room between them are its parts, written apart by ` · ` — a company, what the person did and when.
- **Markdown written without marks is still read.** A section's name on a line of its own starts it; a short line with no sentence after it names a record, and the line under a name that has no time yet says what the person was there. The first line before any section is the person's name.
- **Only the content is taken** (REQ-13): not the fonts, the layout or the pages.
- **Headings are matched by what they mean**, in both languages, with their aliases (`sectionOfHeading`). A time span is found in each of the ways it is written (`periodIn`).
- **An import is always a new résumé** (D8): its own id, its own times, and a name nothing else in the library has (`uniqueName`). The file is never modified, and no résumé already there changes.
- **Twenty megabytes is the most that is read** (`LIMIT`). The picker is told so, and a file that comes back unread is reported as too large.
- **Each way of failing says which** (`DataError`): `unsupported`, `corrupt`, `scanned` (a PDF with no text in it), `docx` (a Word file that cannot be parsed), `tooLarge`. `importer.tsx` gives each a title and a body. A reader that fails any other way is reported as corrupt, which is why the readers throw `DataError` themselves.
- **A record's list is cut at dashes only**, never at commas: a skill that is itself a list ("Git, CI/CD") is one item (L8).

## Export, delivery and the web host (`exports.ts`, `exporter.tsx`, `files.ts`, `zip.ts`, `web/host.js`)

`makeExport` is in `exports.ts` and the dialog in `exporter.tsx`. `files.ts` holds `deliver`, `offer` and `uniqueFileName`; `zip.ts` holds `zipFiles`; the writing half of `markdown.ts` holds `toMarkdown`. The web host is `web/host.js`, named by `nsh.json`.

- **Every format is made in one place**, `makeExport(resume, format)`: PDF, PNG, Markdown and JSON. A format made anywhere else is one the dialog can neither offer nor report.
- **What goes out is what was on screen.** The PDF and the PNG come from `layoutResume` with the shared `measurer`, the same pages the preview shows (D3). The Markdown and the JSON are made from the résumé alone.
- **A PNG is one image per page, at twice the page's points** (`EXPORT_SCALE`). The files are named `<stem>-1.png`, `<stem>-2.png` and so on when there are several.
- **On the desktops a file is written to `Exports` under the app's data folder**, then offered from there with the system's share sheet. **On the web the page downloads it**: `deliver` calls `host.call("files.download")`, because the sandbox cannot reach the browser.
- **Several files go to a browser as one ZIP** (`zipFiles`), because a browser asks before it downloads more than one file at a time. Every field of a ZIP is little-endian, whatever the machine writing it (L5).
- **A host function exists in two places at once**: in the `functions` map of `web/host.js`, and by name under `capabilities.host` in `nsh.json`. `pages.print` is declared there and implemented nowhere, a leftover of the first approach to PDFs (D2). Calling it throws.
- **Names come from `fileStem` and `uniqueFileName`**: no character a file name cannot hold, and nothing written over a file already in the folder.

## Breaks when

- A font file is added without its license text beside it (L7), or without the `?url` import and the `sourceOf` mapping in `pdfFonts.ts`.
- Nothing can draw off screen, as where there is no `OffscreenCanvas`: a résumé with a picture character cannot be exported, and the writer says so (L11).
- A résumé is written in Korean, or any script the app's fonts do not hold: it prints, and that text cannot be selected.
- A parser walks bytes without checking for the end: a malformed file hangs the app instead of failing.
- A format is added without a `DataProblem` kind and its two messages.
- A test on a real host waits for the picker. Only a headless run stands in for it (L17).
- `web/host.js` is edited while `nsh run --target web` is running: the dev server serves the snapshot it took at start. Restart it (L12).
- A host function is added to one of its two places only: the call is refused, or nothing answers it.
- A file is written outside this folder, or a name is built from `resume.name` by hand.

## When to update

- A font is added, removed or mapped differently; the encoding or the subsetting changes; a limit of the writer moves.
- A format, a heading alias, a way of writing a time span or a way of failing is added.
- A delivery path or a host function is added or removed; the ZIP or the naming rule changes.
