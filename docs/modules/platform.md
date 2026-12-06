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
- **What a rich text sets in bold is set in the bold file's own glyphs** (`weight: 700`, `layout.md`): Inter Bold, or the serif face's bold. The glyphs keep their way back to their characters, so the words are selected and copied as the same words (REQ-20, REQ-27). Chinese comes in one file: its bold is the same glyphs, stroked as well as filled, and is text all the same. An italic is a slant of the same glyphs, an underline a line drawn under them, and a link an annotation of the page over its words, with the address it opens.
- **`exportPdf` rejects** when a font could not be read or a picture could not be drawn. It does not write a page with a hole in it.

## Import (`importer.tsx`, `office.ts`, `markdown.ts`, `portrait.ts`)

`importer.tsx` holds the dialog, `importDocument` and `importBytes`; `office.ts` holds `readZip`, `docxToMarkdown`, `pdfToMarkdown` and the two that find a file's portrait, `pictureInPdf` and `pictureInDocx`; the reading half of `markdown.ts` holds `parseMarkdown` and `assertReadable`; `portrait.ts` holds `portraitIn`, which makes that picture the résumé's photo. `parseBackup` is in `src/domain/backup.ts`. The tests read files made by hand, in `src/testing/files.ts`: a PDF from its objects, a picture as a PDF holds it.

- **A text file is read as the encoding it was written in.** UTF-8, as the app writes; UTF-16 where the file starts with its mark, as Windows writes it, from either side of its byte pairs; a Chinese file in an older encoding as GB18030.
- **No compressed stream opens out beyond `OPENED_LIMIT`** (32 MB), whether it comes from a Word file's archive or a PDF's stream. What a résumé needs is a fraction of it; a stream that would open out further is refused with a `DataError` (the Word file) or passed over (the PDF's stream), and never exhausts the app's memory.
- **Everything becomes Markdown first, then a résumé.** A PDF is read through its fonts' `ToUnicode` tables and a DOCX through its `word/document.xml`; both come out as Markdown, and one reader (`parseMarkdown`) maps the headings to the fixed modules. There is one mapping to keep in step with the requirements, for every format.
- **A PDF is read as its objects say, however a generator wrote them.** Objects packed in a compressed object stream (`/Type /ObjStm`, PDF 1.5 and later) are unpacked; a dictionary may wrap across lines; text drawn inside a form XObject is read with the fonts of the page that draws it; a byte above 127 of a simple font is read the Windows way, unless the font says MacRoman, so a bullet and a dash come back as themselves. A line is where the text sits down the page, not where an object ends: a move along a line (`Td` with no drop) does not end it, and runs drawn at the same height are one line. **Where a run ends is said by its glyphs**: the font's own widths (`/W`, `/Widths`), else what a character of its kind usually measures. The room the glyphs leave before the next run divides them: none, a space, or ` · ` — a company, what the person did and when. A line has the size and weight of its first run. A line that ran to its column's edge with its sentence open is read on with the line under it, as the paragraph or the point it was; a section's name set a letter at a time (`S u m m a r y`) is closed up before it is matched.
- **Markdown written without marks is still read.** A section's name on a line of its own starts it; a short line with no sentence after it names a record — unless it only says a year ("Class of 2014") — and the line under a name that has no time yet says what the person was there. A record's line carries what a text PDF puts on one line, "Company, Role · 2020 – 2022": the company and the role part at the first comma, unless what follows is how a company's name ends ("Acme, Inc.") or where a school's name ends and its degree begins. One date alone is a record's start where it has no end. What a record is missing is read off the lines under it — a job's role, then its place; a school's degree, then its field — from a short line with no time, or from what a line that says when says besides it. A list written as a name on one line and the rest under it, as a sidebar does, is one entry.
- **The name is the first `# ` line that is not a section.** A PDF's reader writes it there: the line in the largest type that is neither a section's name nor a way to reach the person, wherever it stands — a sidebar may come before it — and, where no line is markedly larger, the first line that reaches no one.
- **Only the content is taken** (REQ-13): not the fonts, the layout or the pages. The portrait is content: **a PDF's or a Word file's portrait becomes the résumé's photo** (D17). In a PDF it is the largest picture at the head of the first page that is printed the size a portrait is — at least 40 pt a side, at most 40 % of the page's width, nearly square, its top in the upper 45 % of the page — because an icon is smaller, a band or a background is wider, and a picture of one or two colours is a mark or a monogram. It is found through the page's content and the forms it draws, upright only. In a Word file it is the first picture in the document of that size. What is read: a JPEG kept whole, and raw pixels in gray, RGB or CMYK, indexed, at 1 to 16 bits, compressed with Flate (with the PNG and TIFF predictors), ASCII85 or RunLength. JPEG 2000, a fax, JBIG2 and LZW are not: such a file imports with its words and without its photo. An image's stream is opened by the portrait reader alone, under `OPENED_LIMIT`. `portrait.ts` keeps the photo as the picker keeps one (D17).
- **Headings are matched by what they mean**, in both languages, with their aliases (`sectionOfHeading`), in the singular as in the plural ("Skill", "Work Experiences"). A word that merely starts like a section's name is not one: something may follow a section's name only after a separator. A time span is found in each of the ways it is written (`periodIn`).
- **An import is always a new résumé** (D8): its own id, its own times, and a name nothing else in the library has (`uniqueName`). The file is never modified, and no résumé already there changes.
- **Twenty megabytes is the most that is read** (`LIMIT`). The picker is told so, and a file that comes back unread is reported as too large.
- **Each way of failing says which** (`DataError`): `unsupported`, `corrupt`, `scanned` (a PDF with no text in it), `docx` (a Word file that cannot be parsed), `tooLarge`. `importer.tsx` gives each a title and a body. A reader that fails any other way is reported as corrupt, which is why the readers throw `DataError` themselves.
- **A record's list is cut at dashes only**, never at commas: a skill that is itself a list ("Git, CI/CD") is one item (L8).
- **The Markdown's marks are read wherever they stand in a rich text** (`markdownRuns` in `src/platform/inline.ts`): `**…**` is bold, `*…*` italic, `<u>…</u>` underlined, `[words](address)` a link, in the summary and in a record's points alike, and a mark that nothing closes stays the characters it is made of. A link is kept as `safeLink` says. A bullet two spaces or more under the point before it is read a level deeper, a third level as the second, and a line of a record that is no bullet is read as a point: a text written without marks set each line as a point. A text PDF's bold words are not read as bold: its reader writes no `**`.
- **A certificate keeps its issuer and its date apart**, however the line divides them: "Name, Issuer, Date" as the app writes it, "Name · Issuer · Date" as a PDF's runs come apart, "Name · Issuer" with no date, or a date alone.

## Export, delivery and the web host (`exports.ts`, `exporter.tsx`, `files.ts`, `zip.ts`, `web/host.js`)

`makeExport` is in `exports.ts` and the dialog in `exporter.tsx`. `files.ts` holds `deliver`, `offer` and `uniqueFileName`; `zip.ts` holds `zipFiles`; the writing half of `markdown.ts` holds `toMarkdown`. The web host is `web/host.js`, named by `nsh.json`.

- **Every format is made in one place**, `makeExport(resume, format)`: PDF, PNG, Markdown and JSON. A format made anywhere else is one the dialog can neither offer nor report.
- **What goes out is what was on screen.** The PDF and the PNG come from `layoutResume` with the shared `measurer`, the same pages the preview shows (D3). The Markdown and the JSON are made from the résumé alone. The Markdown is written in the résumé's own language, its section titles and dates as its page has them (D16), and leaves out what is empty, as the page does.
- **The Markdown writes a rich text as Markdown, and reads back as it wrote** (`blockAsMarkdown`): bold as `**…**`, italic as `*…*`, underline inside `<u>…</u>`, a link as `[words](address)`; a character of the text that Markdown would read as a mark is written after a backslash, and a line that would begin a heading, a quote or a list item begins with one. Space at the edge of what is marked stays outside the marks. A record's points are bullets, a deeper one two spaces in, the width of `- `; a block that is no point is a bullet too, as nothing else would be read as a point.
- **A PNG is one image per page, at twice the page's points** (`EXPORT_SCALE`). The files are named `<stem>-1.png`, `<stem>-2.png` and so on when there are several.
- **On the desktops a file is written to `Exports` under the app's data folder**, then offered from there with the system's share sheet. **On the web the page downloads it**: `deliver` calls `host.call("files.download")`, because the sandbox cannot reach the browser. The share sheet is `Share`, of the `nsh-extra` module since NSH 0.8.0 (D22), turned on for `share` alone and imported by `src/platform/share.ts` alone: a unit test that reaches the module cannot be loaded by a real host (L46).
- **Nothing is written over a file already in the folder.** `deliver` reads the folder's names and gives the files others, with `uniqueFileNames`: a set is numbered together (`Resume 2-1.png` and `Resume 2-2.png`), so pages exported side by side keep their step. The message that says what was exported names the files as they were written.
- **Several files go to a browser as one ZIP** (`zipFiles`), because a browser asks before it downloads more than one file at a time. Every field of a ZIP is little-endian, whatever the machine writing it (L5).
- **A host function exists in two places at once**: in the `functions` map of `web/host.js`, and by name under `capabilities.host` in `nsh.json`. One declared in `nsh.json` alone is a permission for nothing (D2).
- **Names come from `fileStem` and `uniqueFileNames`**: no character a file name cannot hold, and nothing written over a file already in the folder.
- **The app's icon is `assets/icon.png`**, named by `icon` in `nsh.json`: 1024 × 1024, the picture on 80 % of the square with clear margins around it and its own soft shadow. A package takes the picture as it is, so the margins are what make it the size of the other icons in a Dock: the macOS bundle's `AppIcon.icns` in every size from 16 to 1024, and the web's 32 (the favicon), 180 (the touch icon), 192 and 512 (the manifest's) come from that one file.

## Breaks when

- A font file is added without its license text beside it (L7), or without the `?url` import and the `sourceOf` mapping in `pdfFonts.ts`.
- Nothing can draw off screen, as where there is no `OffscreenCanvas`: a résumé with a picture character cannot be exported, and the writer says so (L11).
- A résumé is written in Korean, or any script the app's fonts do not hold: it prints, and that text cannot be selected.
- A parser walks bytes without checking for the end: a malformed file hangs the app instead of failing.
- A stream is inflated without `maxOutputLength`: a file of a few dozen kilobytes opens out past the app's memory.
- An archive's entry names are read a byte a character: one written in UTF-8 (as `zipFiles` writes) comes back garbled. The entry's eleventh flag says which it is.
- A synchronous loop is given megabytes to walk one bit at a time: a call into JS has a budget of two seconds, and the runtime interrupts it (L24).
- A format is added without a `DataProblem` kind and its two messages.

- A mark is written into the Markdown by hand, with a space inside it or a character of the text's own unescaped, or read in a record by a rule of its own: Markdown reads no mark there, or reads too many.
- A test on a real host waits for the picker. Only a headless run stands in for it (L17).
- `web/host.js` is edited while `nsh run --target web` is running: the dev server serves the snapshot it took at start. Restart it (L12).
- A host function is added to one of its two places only: the call is refused, or nothing answers it.
- A file is written outside this folder, or a name is built from `resume.name` by hand.
- A canvas is read back without `scale: 1`: it draws at the screen's pixels per point, and a photo comes out twice the size on a Retina display. No headless test sees it (L27).
- A regular expression ends a Chinese word with `\b`: `\w` is ASCII, and no boundary is there (L28).
- A PDF's runs are placed by a guess at their width, or a line takes the size of the run after its first: the parts of one line come back apart, or stuck to the wrong one (L29).
- A reference is read as a number: `Number("3 0 R")` is `NaN`, and the page tree is not walked (L30).
- A picture is put at `assets/icon.png` edge to edge, or with margins of its own: macOS shows it larger than every other icon in the Dock, and the web's favicon and touch icon keep the same margins.

## When to update

- A font is added, removed or mapped differently; the encoding or the subsetting changes; a limit of the writer moves.
- A format, a heading alias, a way of writing a time span or a way of failing is added.

- A way a PDF's picture can be compressed or coloured is added to the portrait reader; the picture that is taken for a portrait is chosen differently, or the size a photo is kept at moves.
- A delivery path or a host function is added or removed; the ZIP or the naming rule changes.
- The app's icon changes, its picture is redrawn, or a package stops taking it from `nsh.json`.
- A field comes to hold a rich text, or the Markdown's marks change.
