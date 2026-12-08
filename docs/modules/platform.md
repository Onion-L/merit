# platform

The edge of the app: where files come in and go out. It is the only folder that writes files, offers the share sheet, shows the save panel or calls the host. Starts at `src/platform/exports.ts` for the way out, and `src/platform/importer.tsx` for the way in.

## Rules of the module

- **Nothing leaves the device.** A file reaches the user by being written where the save panel chose, to the app's own folder, or handed to the page for a download, and goes nowhere else.
- **What comes in is untrusted.** Every parser here reads bytes a stranger wrote. It checks its bounds, and it fails with a `DataError`, never with a hang or a crash.
- **A file the app makes is a `MadeFile`** (`files.ts`): a name, a type, bytes. Every format produces these from one place, `makeExport`.

## Import (`importer.tsx`, `office.ts`, `markdown.ts`, `portrait.ts`)

`importer.tsx` holds the dialog, `importDocument` and `importBytes`; `office.ts` holds `readZip`, `docxToMarkdown`, `pdfToMarkdown`, the app's own PDF's envelope, `pdfEnvelopeOf` and `meritInPdf` ([D32](../DECISION.md#d32--a-pdf-of-the-app-s-own-says-its-template-and-its-sections-shape-beside-its-pages-and-takes-them-back)), and the two that find a file's portrait, `pictureInPdf` and `pictureInDocx`; the reading half of `markdown.ts` holds `parseMarkdown` and `assertReadable`; `portrait.ts` holds `portraitIn`.

- **Everything becomes Markdown first, then a résumé.** A PDF is read through its fonts' `ToUnicode` tables and a DOCX through its `word/document.xml`; both come out as Markdown, and one reader (`parseMarkdown`) maps the headings to the fixed modules, and one it has no name for to a section of the user's own. What the words cannot say of a PDF of the app's own — the template, the style, the sections' order and hiding, the photo's switch — the file says beside its pages, and `importBytes` lays beside the words before the coercion ([D32](../DECISION.md#d32--a-pdf-of-the-app-s-own-says-its-template-and-its-sections-shape-beside-its-pages-and-takes-them-back)); a file without the envelope reads as any PDF does.
- **An import is always a new résumé** (D8): its own id, its own times, and a name nothing else in the library has (`uniqueName`). The file is never modified, and no résumé already there changes.
- **Each way of failing uses `DataError` ([resume.md](resume.md#the-backup-file-srcdomainbackup.ts))** (`src/domain/backup.ts`); `importer.tsx` maps each `DataProblem` to a user-facing title and body.
- **The Markdown's marks are read wherever they stand in a rich text** (`markdownRuns` in `src/platform/inline.ts`): `**…**` is bold, `*…*` italic, `<u>…</u>` underlined, `[words](address)` a link — inside `<` and `>` where the address has brackets of its own — and a backslash at a line's end a break inside the same block, so that no line of it is read as a line of a record. A link is kept as `safeLink` says. The export writes each of these as Markdown reads it, that what comes back is what went in.
- **A labeled line before the first section is an extra of the head** ([D28](../DECISION.md#d28--the-head-carries-up-to-four-label-value-entries-of-the-user-s)): 「微信：wx_12345」 comes back as the words the user wrote, whatever its value reads as; a bullet line, a line mixed with separators and a bare address on its own read as they always did. See [Markdown round-trip](../../src/platform/markdown.test.ts).
- **A heading that names no built-in is a section of the user's own** ([D27](../DECISION.md#d27--a-module-of-the-user-s-own-is-a-section-of-the-resume-in-one-of-the-two-shapes-its-sections-already-take)): the lines under it, to the next heading the app can name, are kept whole. Deeper headings under it start records — the name and what the person was said apart, a line under one that says a time the record's dates, the bullets and the lines under that its points — and the section is a list of them; without any, a line a paragraph and the section a text. The order a file's sections stand in is still not kept ([D19](../DECISION.md#d19--a-r-sum-s-sections-are-its-user-s-to-order-to-hide-and-to-name)), and a section its user renamed is not recognised: it comes back as a section of the user's own, its words kept and their place changed, as a `Website: …` line becomes an extra ([D28](../DECISION.md#d28--the-head-carries-up-to-four-label-value-entries-of-the-user-s)). See [Markdown round-trip](../../src/platform/markdown.test.ts).

See tests for behavioral verification:
- [document reader](../../src/platform/office.test.ts)
- [inline marks, written and read](../../src/platform/inline.test.ts)
- [Markdown round-trip](../../src/platform/markdown.test.ts)
- [PDF text extraction](../../src/platform/pdf.test.ts)
- [portrait extraction](../../src/platform/portrait.test.ts)

## Export, delivery and the web host (`exports.ts`, `exporter.tsx`, `files.ts`, `savePanel.ts`, `zip.ts`, `web/host.js`)

`makeExport` is in `exports.ts` and the dialog in `exporter.tsx`. `files.ts` holds `deliver`, `offer` and `uniqueFileName`. `savePanel.ts` is the app's one import of `merit-native`, the Rust crate that shows the system's save dialog. `zip.ts` holds `zipFiles`. The writing half of `markdown.ts` holds `toMarkdown`. The web host is `web/host.js`, named by `nsh.json`.

- **Every format is made in one place**, `makeExport(resume, format)`: PDF, PNG, Markdown and JSON.
- **What goes out is what was on screen.** The PDF and the PNG come from `layoutResume` with the shared `measurer`, the same pages the preview shows (D3). The PDF says beside its pages what they cannot carry — the template, the style, the sections' order and hiding, the photo's switch ([D32](../DECISION.md#d32--a-pdf-of-the-app-s-own-says-its-template-and-its-sections-shape-beside-its-pages-and-takes-them-back)). The Markdown and the JSON are made from the résumé alone.
- **The modules of the user's own go out like the built-ins** ([D27](../DECISION.md#d27--a-module-of-the-user-s-own-is-a-section-of-the-resume-in-one-of-the-two-shapes-its-sections-already-take)): the Markdown writes them in the résumé's order, under the name its user gave, and leaves the hidden and the empty out (see [Markdown round-trip](../../src/platform/markdown.test.ts)); the JSON backup carries the whole résumé (`toBackup`). The way back in reads a heading that names no built-in as a section of the user's own, as the import above says.
- **The head's extras go out as lines of their own** ([D28](../DECISION.md#d28--the-head-carries-up-to-four-label-value-entries-of-the-user-s)): one `label：value` line a rendered pair, after the ways to reach the person, the colon the résumé's language chooses; a pair with a side empty is written nowhere. See [Markdown round-trip](../../src/platform/markdown.test.ts).
- **Desktop delivery goes through the system's save panel** ([D31](../DECISION.md#d31--the-desktops-export-through-the-system-s-save-panel-in-the-app-s-own-rust)): `SavePanel.save` in `ext/merit-native` shows the platform's dialog with the first file's name and extension, then writes the files where the user chose — the first under the chosen name, a set's others beside it under their own names, numbered apart from files already there. A cancelled dialog writes nothing and says nothing.
- **Where there is no save panel, the app's `Exports` folder is the way out**, then the share sheet as before: a platform without file dialogs (headless tests), or one that could not show the panel. Web delivery calls `files.download` across the sandbox.
- **Several files go to a browser as one ZIP** because a browser may prompt before allowing multiple downloads. The panel writes them as separate files.

See tests for behavioral verification:
- [canvas host (PNG export, portrait resize, font loading, web list indent)](../../src/platform/exports.test.ts)
- [delivery and archive](../../src/platform/files.test.ts)
- [export through the save panel, and a cancelled panel](../../src/app.test.tsx)
- the save panel's naming and file type in `ext/merit-native` (`cargo test`)

## Breaks when

- Keep the font's license beside the asset and register the font in `pdfFonts.ts`.
- A résumé is written in Korean, or any script the app's fonts do not hold: it prints, and that text cannot be selected.
- A parser walks bytes without checking for the end: a malformed file hangs the app instead of failing.
- Keep large byte processing bounded. The NSH test runner interrupts a JavaScript call after two seconds.
- A format is added without a `DataProblem` kind and its two messages.
- A host function is added to one of its two places only: the call is refused, or nothing answers it.
- A file is written outside this folder or outside the save panel's chosen folder, or a name is built from `resume.name` by hand.
- TSX reaches `merit-native` from anywhere but `savePanel.ts`, or a unit test loads it.

## When to update

- A font is added, removed or mapped differently; the encoding or the subsetting changes.
- A format, a heading alias, a way of writing a time span or a way of failing is added.
- The PDF's envelope gains a field, or its key or format name changes ([D32](../DECISION.md#d32--a-pdf-of-the-app-s-own-says-its-template-and-its-sections-shape-beside-its-pages-and-takes-them-back)).
- A way a PDF's picture can be compressed or coloured is added to the portrait reader; the picture that is taken for a portrait is chosen differently, or the size a photo is kept at moves.
- A delivery path or a host function is added or removed; the save panel's dialog, the ZIP or the naming rule changes.
- The app's icon changes, its picture is redrawn, or a package stops taking it from `nsh.json`.
- A field comes to hold a rich text, or the Markdown's marks change.
