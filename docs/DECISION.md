# Decisions

The choices the code cannot explain: what was decided, why, what was set aside, and what follows from it.

Read the entry for an area before proposing to change how it works. A proposal that reverses one gets a new entry, and the old one is marked superseded. Entries are never deleted. Other documents point here as `D<n>`.

## Contents

- D1 · Build merit on NSH
- D2 · PDFs are written in the app, not by the host or a native library
- D3 · One layout for the preview and paginated exports
- D4 · Dark paper is a remap on screen only
- D5 · Style belongs to the résumé, not to its template
- D6 · Simplified Chinese is the source of every message
- D7 · The interface kit is the app's own, over `nsh/base`
- D8 · An import always makes a new résumé
- D9 · The sample résumé is fictional, and stays so
- D10 · The header is a title row and a tab strip
- D11 · The working documents stay out of git; the agent documents go in
- D12 · The agent's documentation is layered
- D13 · The header's rows are one surface, and the tab strip has room
- D14 · The header is one row
- D15 · The keys a menu shows are bound: the shell's for the app, the editor's for a résumé
- D16 · A Markdown export is written in the résumé's own language
- D17 · A file's portrait becomes the résumé's photo
- D18 · A tab with changes not written asks before it closes
- D19 · A résumé's sections are its user's to order, to hide and to name
- D20 · The summary's bold is runs beside its words, and in the field it is a text drawn over the input (superseded by D21)
- D21 · A rich text is the résumé's own shape, and its field is `nsh/base`'s `RichEditor` under the résumé's one history
- D22 · The app is on NSH 0.8.1, and shares through `nsh-extra`
- D23 · Tests specify observable behavior
- D24 · The landing page is a web project of its own, under `landing/`, whose window is a picture of the app
- D25 · A density is read off the style's numbers, not kept beside them
- D26 · One-page fitting steps down to fixed readability bounds and stores nothing beside the style
- D27 · A module of the user's own is a section of the résumé, in one of the two shapes its sections already take
- D28 · The head carries up to four label/value entries of the user's
- D29 · The head's photo is its resume's to show, and every template draws it at one size
- D30 · Three more templates: two one-column looks and a second side-column arrangement
- D31 · The desktops export through the system's save panel, in the app's own Rust
- D32 · A PDF of the app's own says its template and its sections' shape beside its pages, and takes them back
- D33 · The landing page is hosted on Cloudflare Workers
- D34 · Skills is one rich text, not a list of records
- D35 · A card draws the head's photo in its own shape, and a circle still trims it to its square
- D36 · A list is a bullet's or one that numbers its items
- D37 · A run's size is the page's points, and a block's place is the user's where they say it

## When to add

- When choosing between real alternatives where the code will not show the reason: a platform, a format, where something lives, what is in scope, a policy.
- At the time of the decision. An entry written later says where it was read from.

## When to update

- **A decision is reversed or narrowed.** Write the new entry, and set the old one's status to "superseded by D<n>". The old entry stays: the next reader needs to know it was tried.
- **A consequence turns out wrong, or a constraint changes.** Add a line under Consequences, with its date. Leave what was true at the time.
- **An alternative that was set aside is tried after all.** That is a new entry.

## How to write an entry

`### D<n> · <the decision in a line>`, then **Status**, **When**, **Context**, **Decision**, **Why**, **Alternatives** and **Consequences**. A few sentences each. Where a field is unknown, because the alternatives were never written down, say "not recorded" rather than guess. A `REQ-<n>` names a requirement of the PRD, which is not in the repository (D11): say in the entry what the requirement asks.

---

### D1 · Build merit on NSH

- **Status**: active.
- **When**: 2026-11-27, in the spike. Recorded 2026-11-28 from `docs/spike-verification.md`, removed 2026-12-06.
- **Context**: a local-first résumé editor needs three hard things: text measured exactly enough to cut A4 pages, a real PDF export, and a native macOS app, with the web as a second target.
- **Decision**: build on NSH (Native Shell) 0.7.2. TSX over signals, in a QuickJS sandbox, rendered natively.
- **Why**: the spike proved the two risks. A canvas measures with the platform's own text engine (CoreText on macOS), so what is measured is what is drawn. A page's unscaled DOM can be reached from the page that hosts it. No blocker was found.
- **Alternatives**: not recorded.
- **Consequences**: one code base for macOS and the web, and no npm dependency. Everything in the NSH model applies. NSH has no printing API, which led to D2.

### D2 · PDFs are written in the app, not by the host or a native library

- **Status**: active.
- **When**: 2026-11-28, in 73892de. Recorded the same day from that commit and the spike.
- **Context**: NSH has no print or PDF API, and the TSX sandbox has no DOM. The spike got a PDF on the web by cloning the pages into a print container and calling `window.print()`. The desktop had no path. The spike left two options open: a Rust extension with a PDF library, or an embedded WebView reusing the print clone.
- **Decision**: a PDF writer in TypeScript inside the app. It draws the same `Document` the preview shows, and embeds the app's own fonts as subsets.
- **Why**: a real text PDF on every platform from one code base, with no native code to build for each. The pages read the same on every machine, because the fonts travel in the file. The text can be found and read by the systems that sort applications (REQ-14), which a print dialog's output does not promise.
- **Alternatives**: a Rust extension with a PDF library; an embedded WebView with the print clone. Both were set aside. The reasoning was not recorded.
- **Consequences**: the font and file-format code in four files to maintain (`pdf.ts`, `truetype.ts`, `kerning.ts`, `pdfFonts.ts`). System fonts stand in with Inter. Characters outside the app's fonts are pictures. A canvas is needed. `pages.print` is still declared in `nsh.json`, from the first approach. 2026-12-05: `pages.print` is removed from `nsh.json`; nothing had called it.

### D3 · One layout for the preview and paginated exports

- **Status**: active.
- **When**: 2026-11-28, in 7b1b91c and 535af3b. Recorded the same day from those commits and the header comments of `src/layout/`.
- **Context**: the preview, the PNG export and, later, the PDF each need the résumé's pages. REQ-11 asks that what is exported match the preview in pages, order and layout.
- **Decision**: one engine turns a résumé into a `Document` of positioned items (`layoutResume`). Every renderer draws those items, and lays out nothing itself.
- **Why**: there is one place for a line break or a page cut to be right or wrong. A second layout is a second thing to keep in step, and the first difference is a résumé that prints otherwise than the user approved.
- **Alternatives**: not recorded.
- **Consequences**: text is measured by the platform's engine, so measuring has to wait for the fonts. A new kind of item is a change in three painters. Dark paper is a remap, never a second layout (D4).

### D4 · Dark paper is a remap on screen only

- **Status**: active.
- **When**: 2026-11-28, in fec4438. Recorded from that commit.
- **Context**: the preview drew the print's white sheet whatever the app looked like, which glared in a dark room. The exports have to stay what an employer receives.
- **Decision**: while the app is dark, the preview draws the pages on dark paper with light writing, by passing each color through `screenColor()` as it is drawn. The items, the layout and every export keep the print's colors.
- **Why**: the user reads the page in the app's appearance. The employer receives it in the print's. One layout serves both if only the colors change on the way to the screen.
- **Alternatives**: not recorded.
- **Consequences**: an accent too dark for the dark sheet is lifted until it reads there, the mirror of the print darkening one to read on white. A test samples the screen's own pixels to hold this.

### D5 · Style belongs to the résumé, not to its template

- **Status**: active.
- **When**: recorded 2026-11-28 from `src/domain/resume.ts` and REQ-08.
- **Context**: a résumé has a template and six style settings: the font, the size, the accent, the leading, the section gap and the margins. The user can switch templates at any time.
- **Decision**: `style` is a field of the résumé. A template supplies the defaults for a résumé that starts in it, and switching templates leaves the style as the user set it.
- **Why**: REQ-08. A new template uses its own default layout, and the style the user set, that still applies, keeps applying. A switch loses nothing.
- **Alternatives**: not recorded.
- **Consequences**: `templateDefaults` is only a starting point. The inspector's settings outlive a switch of template.

### D6 · Simplified Chinese is the source of every message

- **Status**: active.
- **When**: 2026-11-28, in 68db6d2 and 6303d3e. Recorded from those commits and the headers of the two dictionaries.
- **Context**: the app speaks two languages, and must never lack a message in one of them.
- **Decision**: `src/i18n/zh-CN.ts` is the source of the keys. `MessageKey` is derived from it, and `en.ts` is typed against it. A message is looked up when it is drawn, never while a module loads.
- **Why**: the type system makes a missing translation a failure of `nsh check`, instead of a key shown to a user. And a string read while a module loads keeps the language the app started in, while the user can switch at any time.
- **Alternatives**: not recorded.
- **Consequences**: a new message is two edits. Every list of labels is a function.

### D7 · The interface kit is the app's own, over `nsh/base`

- **Status**: active.
- **When**: 2026-11-28, in 6303d3e, which built the kit again. Recorded from that commit.
- **Context**: `nsh/base` gives behavior without a look. The app has a design of its own: tokens, type and motion.
- **Decision**: `src/ui` wraps `nsh/base` elements and primitives and styles them from the theme's tokens. Screens are built from the kit.
- **Why**: the behavior (press, keyboard, focus, the modal state) is hard and already done. The look is the app's, and it changes in one place.
- **Alternatives**: not recorded.
- **Consequences**: a component `nsh/base` does not give is imported directly (`TitleBar`, `Collapsible`, `Select`). The tokens are the design's one source.

### D8 · An import always makes a new résumé

- **Status**: active.
- **When**: 2026-11-28. 9a9ab28 made it true for backups. Recorded from REQ-13, REQ-17 and that commit.
- **Context**: files come in from other tools and from the app's own backups. The recovery of a résumé still in the library used to give the copy the original's id.
- **Decision**: whatever comes in becomes a new résumé: its own id, its own times, and a name nothing else has. The file is never modified, and no résumé already there changes.
- **Why**: REQ-17, a recovery creates a new résumé and never overwrites an existing one. REQ-13, a file that cannot be read changes nothing.
- **Alternatives**: not recorded.
- **Consequences**: the same backup imported twice gives two résumés, the second named apart with a number. That is meant.

### D9 · The sample résumé is fictional, and stays so

- **Status**: active.
- **When**: 2026-11-28, in bbbb30c and ca79cb8. Recorded from those commits.
- **Context**: the sample every new library starts with carried a real person's details, and a stock photo of a third party.
- **Decision**: everything in the sample, the portrait and every test fixture is made up. A person who is nobody in particular, companies and schools that are not real, `example.com`, 555 numbers.
- **Why**: a résumé is among the most personal documents there are. The repository is public. The sample reaches every user's device and every screenshot.
- **Alternatives**: not recorded.
- **Consequences**: the earlier commits still hold the old sample. A new fixture is checked against this before it is committed. 2026-12-06: git history was rewritten to purge `assets/portrait.jpg` from all commits and prune the empty follow-up commit (the sample's text fields in earlier commits had already been replaced).

### D10 · The header is a title row and a tab strip

- **Status**: superseded by D13. The two rows stay; their height, their colors and the look of a tab are D13's.
- **When**: 2026-11-28, in 4c6893d. Recorded from that commit.
- **Context**: the header was one bar, 48 points high, holding the brand, the tabs and the actions.
- **Decision**: two rows of 28 points. On the desktops a title row holds the system's window controls and the name of what is shown, centered. Under it, everywhere, a strip of tabs ending in the actions the screen in front has. The brand leaves the header.
- **Why**: as the design asked. The system's own title-bar height, and the name of what is shown where the system puts it.
- **Alternatives**: not recorded.
- **Consequences**: the web has no title row, as it has no window controls. Closing a tab is state (`src/store/session.ts`).

### D11 · The working documents stay out of git; the agent documents go in

- **Status**: active. Updated 2026-12-06.
- **When**: recorded 2026-11-28, when the agent's documents were added under `docs/`. Updated 2026-12-06, when the user gave the reason and the PRD moved under `.workflow/`.
- **Context**: The repository is public. The PRD may say things that do not belong in an open-source repository, and whether or not it does, the user does not publish it. The agent's documents have to travel with the code they describe.
- **Decision**: `.gitignore` ignores everything in `docs/` but `docs/modules/` and `docs/DECISION.md`, and everything in `.workflow/`. `AGENTS.md`, the module documents and the decision record are versioned. The PRD is not, and is never committed: V1's is `.workflow/v1.0/prd.md`, V1.1's is `.workflow/v1.1/PRD.md`.
- **Why**: a document updated "in the same change" as the code has to be in the same commit. And a pointer in `AGENTS.md` to a file outside the repository dangles on every other machine.
- **Alternatives**: versioning the PRD with the code, so that a `REQ-<n>` can be looked up (set aside: the user does not publish the PRD). Leaving the agent documents unversioned too, which leaves the pointers dangling elsewhere. Or putting them in a second folder for docs, away from the working documents.
- **Consequences**: nothing under `docs/` or `.workflow/` but the module documents and this record can be relied on by an agent; on another machine it is not there. A `REQ-<n>` cannot be looked up from the repository; how an entry cites one is under How to write an entry. The spike note and the implementation record were removed on 2026-12-06. A working document may be out of date; agents rely on tests for current behavior.

### D12 · Documentation is layered: decisions, module docs, and tests

- **Status**: active. Updated 2026-12-06.
- **When**: recorded 2026-11-28, updated 2026-12-06.
- **Context**: One instruction file held everything. It was loaded into every session whether or not the task needed it, and it fell behind the code.
- **Decision**:
  - `AGENTS.md` holds what does not change (what the project is, its commands, the NSH model).
  - `docs/DECISION.md` holds architectural decisions with rationales.
  - `docs/modules/` holds module-specific guides with test references.
  - Tests specify observable behavior.
- **Why**:
  - Context is a finite resource and degrades as it grows.
  - Agents follow instructions but are not helped by overviews of the repository (arXiv:2602.11988).
  - Documentation should explain *why* and *when*, not *what* (that's what tests are for).
- **Alternatives**: one file, kept up to date by hand, which was tried first. A folder per module, each with an index of its own, which was tried next and set aside: it made an index for every module.
- **Consequences**: use `AGENTS.md` (which indexes the module guides), `DECISION.md`, and linked sources. Tests are the source of truth for behavior.

### D13 · The header's rows are one surface, and the tab strip has room

- **Status**: superseded by D14. Its room and one-surface rules hold; its two rows do not.
- **When**: 2026-11-28, after the user found the header crowded and closed-in in the app as 5829da8 had built it on D10. Recorded the same day, from that code and from pictures of it on the macOS target.
- **Context**: D10 gave the header two rows of 28 points. As built, the strip was too short for what it held. Its labeled actions were 32 points high in a 28-point row, so they touched the lines above and below. The way to start a résumé was a filled box glued to the first tab, and it was drawn as an ellipsis. The title row, the strip and the current tab each had a color of their own: three bands and two lines in 56 points. Nothing was inset from the window's edges.
- **Decision**: D10's rows stay, on one surface. The title row is the system's 28 points. The strip is 40 points: nothing in it is taller than 28, and it is inset 14 points at both ends, where the system's window controls begin. Both rows take the background's color, and the only line is under the strip. The library and each open résumé are pills; the current one is filled and another keeps quiet until the pointer rests on it. The way to start a résumé is a plus after the last tab, quiet as well. Importing, on the library, is a quiet action and not an outlined one.
- **Why**: room around each control and one surface open the top of the window. A pill reads as one of a few choices; a box with a line on top reads as hung from the row above. A plus says "new" where an ellipsis says "more", and three kinds of menu showed that same ellipsis.
- **Alternatives**: one bar holding the window controls, the tabs and the actions, as before D10 and as most browsers do. Set aside: the name of what is shown belongs where the system puts it, which is why D10 chose two rows. Keeping 28 points and making the controls smaller to fit. Set aside: controls smaller still are the fault being corrected. The header in the sidebar's color, continuous with the editor's panels and status bar. Set aside: the kit's hover colors are all but invisible on that color in the light appearance, and the controls of the header live on their hovers.
- **Consequences**: the header is 12 points taller than under D10: 68 points on the desktops, out of the 680 the window has at its smallest. The current tab no longer hangs from the title row, there being no line to hang from. A long name is cut at 240 points in its tab, and tabs give up their width to fit beside one another. `src/app.test.tsx` measures that each control stands clear of the strip's edges and that neither row has a color of its own. On the web the strip is the one row, 40 points.

### D14 · The header is one row

- **Status**: active.
- **When**: 2026-11-30, after the panels were redesigned as cards and the user asked for the header to follow a picture of one bar. Recorded from that code and the picture.
- **Context**: D13 kept D10's two rows on one surface: a title row of 28 with the system's window controls and the name of what is shown, and a 40-point strip of tabs and actions — 68 points before the window's content begins. With the editor's panels now laid out as cards of rows, the user asked for the header as browsers have it: one bar holding the window controls, the tabs and the actions. The alternative D13 had set aside.
- **Decision**: one row of 48 points (`HEADER_ROW`). On the desktops a `TitleBar` layer fills it, so the window stays movable and the system's controls sit at its left; the row's content starts past them. The library is the row's first control, an icon and no label, filled when it is the screen in front. Then each open résumé as a pill (the current one filled, a long name cut at 240 points, a tab no narrower than 88), and a plus after the last. At the row's right, the actions the screen in front has. The name of what is shown is the name of its tab; the centered title leaves. On the web the row is the same without the controls layer and the room for it. The row takes the background's color, and the only line is under it.
- **Why**: one row gives the content 20 more points than D13's two, and the tabs the room the narrower window needs. The tab already says what is shown; the centered title said it twice.
- **Alternatives**: keeping the two rows and only restyling them — set aside, the height was the point. Making the tabs narrower only — the room went to the controls, not the tabs. Moving the actions under the tabs — two rows again.
- **Consequences**: `nsh.json`'s `titleBar.height` is 48 and its controls are offset to the row's middle. At the smallest window (1024) with seven résumés open, the tabs sit at their 88-point floor beside the room the controls take; the floor is what keeps the seven from pushing the actions off the window. A tab pressed on its middle still moves the window only in the empty stretch between the tabs and the actions, where the `TitleBar` layer is the topmost view.

### D15 · The keys a menu shows are bound: the shell's for the app, the editor's for a résumé

- **Status**: active.
- **When**: 2026-12-05, found while the app was gone over. Recorded the same day.
- **Context**: the header's menu and its settings button showed ⌘N, ⌘I and ⌘, as shortcuts. Nothing was bound to them. `screens.md` said the editor held the only key bindings in the app, and the editor binds undo, save, export, the panels and the zoom. A user who pressed ⌘N got nothing, which `ui.md` lists as a fault.
- **Decision**: the shell binds the app's keys (`appKeys` in `Shell.tsx`): new, import and settings, on every screen and wherever the focus is. The editor goes on binding each résumé's. A `shortcut` shown anywhere is bound in one of the two.
- **Why**: the labels were right. On a desktop ⌘N and ⌘, are what a user tries first, and binding them was less code than taking them off the menus.
- **Alternatives**: removing the three labels (set aside: the app would be less than it appeared to be). Binding them in each editor (set aside: the editor is not mounted on the library, and a key of the app is not a key of one résumé).
- **Consequences**: `screens.md` says keys are bound in two places. `src/app.test.tsx` presses the three, on the library and in the editor.

### D16 · A Markdown export is written in the résumé's own language

- **Status**: active.
- **When**: 2026-12-05. Recorded the same day. Until then the export passed the language the app showed; no entry says why.
- **Context**: `toMarkdown(resume, language)` writes the section titles and the dates in a language. With the app's language, a Chinese user exporting an English résumé got `## 工作经历` and `2024年6月` in the file, where the page and the PDF say "Experience" and "Jun 2024"; and the other way round for an English user with a Chinese résumé.
- **Decision**: the export is written in the résumé's own language, the one its page is written in (`dateStyleOf`). The function still takes a language, and a caller may ask for another.
- **Why**: REQ-01, the interface's language does not touch the résumé's text. A Markdown export is the résumé's content for other tools (REQ-16), and what goes out is what was on screen.
- **Alternatives**: the app's language (set aside: the file then depends on who exports it rather than on what it holds). No language, the titles left to the importer to guess (set aside: the app knows, and should say).
- **Consequences**: two exports of one résumé are the same file, whoever makes them. The importer reads the titles in both languages, so the way back in is unchanged.

### D17 · A file's portrait becomes the résumé's photo

- **Status**: active.
- **When**: 2026-12-05. Recorded the same day.
- **Context**: The import took the words of a file and nothing else, as REQ-13 asks ("only the content"). The photo is a field of the résumé, so every résumé printed with a portrait came in without one; the user saw it as a bug — a PDF's picture was not shown after the import — and had to pick the photo again. The picture is in the file: a PDF holds it as an image XObject on the first page, a Word file as a part of its archive.
- **Decision**: an import from a PDF or a Word file brings the portrait in as the résumé's photo. It is the picture the first page prints the size a portrait is printed in — in a Word file, the first such picture in the document — and it is kept as the picker keeps a photo (`Picker.pickImages({ maxDimension: 320, quality: 0.85 })` in `src/editor/FieldsPanel.tsx`): its longest side at 320 px, as a data URL. A portrait that is not there, or that cannot be read, is left out, and the words are imported as before.
- **Why**: The portrait is content as the name is. REQ-13 keeps out the fonts, the layout and the pages, and a photo is none of them: a résumé that came in without its photo was not the résumé that was sent. It is kept small because the library holds every photo it imports, in its storage and in every backup, and a page shows a portrait at a few dozen points.
- **Alternatives**: The words only, as before (set aside: the loss the user reported). The file's picture whole, whatever its size (set aside: a photo from a phone is megabytes, held for every imported résumé). The first picture in the file, whatever its size (set aside: a logo, an icon or a company's mark comes first in many a résumé; the size a portrait is printed in tells them apart). Asking whether to bring it in (set aside: D8 already makes an import a new résumé that changes no other, and a wrong photo is replaced in the editor as any photo is).
- **Consequences**: A résumé imported from a PDF or a Word file has a photo where the file has a portrait; Markdown and JSON import as before. A portrait printed wider than 40 % of the page or below the upper 45 % of it, a picture of one or two colours, a JPEG 2000, a fax or an LZW stream is not brought in, and nothing says so: the photo is empty, to be picked by hand. How a file's own JPEG or PNG is kept depends on the host (`portrait.ts`): where a canvas draws, it is drawn small and the smaller of that and the file's bytes is kept; where none draws, as in a headless test run, the file's bytes are kept when small enough and nothing otherwise.

### D18 · A tab with changes not written asks before it closes

- **Status**: active.
- **When**: 2026-12-05. Recorded the same day, from the user's report and their choice among the ways below.
- **Context**: With auto-save off, a change stays in memory until ⌘S or the app leaves (`resume.md`). The library draws every résumé as it is in memory, so once the tab was closed its card showed the change and said 编辑于 刚刚, with nothing to say it was not saved. And any change to the library — a résumé added, named again, thrown away — wrote the whole library, changes waiting included. The user read it as a save nobody asked for.
- **Decision**: closing a tab whose résumé has changes not written asks: 保存, 不保存 or 取消. 保存 writes and closes, 不保存 puts the résumé back as the device holds it and closes, 取消 keeps the tab. The library marks such résumés 未保存, says how many there are, and offers 全部保存. A change to the library writes no longer what waits. Leaving the app still writes everything.
- **Why**: "Not saved" has to mean something. A change the user chose not to write must not reach the device by another road, and what is in memory must not pass for saved. A document saved by hand is closed with a question everywhere, so the question needs no explaining.
- **Alternatives**: Keep the changes in memory and only mark them on the library (set aside: the user asked for the question, and a change with no tab has no status line). Give the changes up without asking (set aside: a press on a close button would throw work away). Save without asking, as leaving the app does (set aside: what happened before, one step later). Stop saving on leaving too (set aside: REQ-19, a normal exit must not lose content, and the setting's words say it writes then).
- **Consequences**: A tab with unwritten changes takes one more answer to close. 不保存 gives up the résumé's undo history with its changes: there is nothing left to step back to. The store keeps what the device holds of each résumé (`written`), which is what a library write puts in place of the changes that wait.

### D19 · A résumé's sections are its user's to order, to hide and to name

- **Status**: narrowed by D27 (2026-12-07): the modules of the user's own are sections now. The three fields and how they work stand; what was kept out is in. Narrowed again by D28 (2026-12-07): the head itself takes up to four entries of the user's.
- **When**: 2026-12-05. Recorded the same day, from the user's choice among four ways of opening the eight modules: naming them again; ordering and hiding them; adding sections; defining a section's fields.
- **Context**: REQ-07 fixed the set, the order and the names of the modules for V1, and the PRD's §4.2 put a custom order and the hiding of modules out of it. Every résumé printed its sections in one order under one set of names. Someone writing for a first job could not put education first, and someone leaving a section out of one application could only empty it. The four ways were set out as steps that can be taken alone; the first two change nothing in what a section holds.
- **Decision**: the three are fields of the résumé, as its style is (D5). `sectionOrder` says in what order the seven sections after the head come, `hidden` which of them never reach the page or an export, and `sectionTitles` a name the user gave a section in place of its own. The head is always first and always shown. On a section's title row the section is dragged by a grip, hidden and shown by an eye, and named again in the place of its title. A module of the user's own, and fields of the user's, stay out of V1.
- **Why**: the order a résumé shows its sections in is decided for each résumé by the person writing it, and it has to travel with the résumé: into every template, into a backup and out again, into the Markdown. The user asked for a section to be moved by dragging it, not from a menu of 上移 and 下移. The first two steps cost little: the engine already drew the sections out of one list, and the panel already listed them out of one.
- **Alternatives**: the order as a setting of the app (set aside: it is the résumé's, as its style is, and a setting would put every résumé in one order). Moving a section from a menu, 上移 and 下移 (set aside: the user asked for a drag). Hiding by folding a section (set aside: folding is of the panel; the page shows a folded section all the same). Two names for a section, one to a language (set aside: a name is one thing its user wrote; where none was given the default goes on being translated). Letting the order carry a section from one column of the two-column template to the other (set aside: each column is drawn as a flow of its own, so the order holds within each).
- **Consequences**: a résumé whose file predates the three reads back as it was: its sections stand as a résumé starts them. A name of the user's is in one language: a résumé whose page is in English prints `实习经历` where its user wrote that. The Markdown export follows the order, the hiding and the names; the way back in does not. The importer knows a section by its own words (`sectionOfHeading`), so a section named by its user is not recognised in a Markdown file, and the order a file's sections stand in is not kept. A drag cannot be held half-way on the macOS and web test targets: the floating title is looked at in a headless run, and was looked at by hand on a real browser and on the macOS target. REQ-07 and §4.2 of the PRD say the new scope.

### D20 · The summary's bold is runs beside its words, and in the field it is a text drawn over the input

- **Status**: superseded by D21, 2026-12-06. The model of it is kept in D21's reader of files from before (`legacyRich`).
- **When**: 2026-12-06. V1.1's REQ-20 and REQ-27, for the summary alone, as the user asked: the other texts that the requirement names can be set in bold the same way, and were not.
- **Context**: REQ-20 asks for bold seen in the field as it is on the page, with the caret, the selection, the input method and the keys of a field of the platform's. `nsh` 0.7.2's `Input` takes plain text. The page already broke a line by measuring each run in its own face, and the PDF writer already had a bold file for each Latin face.
- **Decision**: what the summary sets in bold is kept beside the words, as `summaryBold`: runs of the résumé, as its style is (D5). `summary` stays one string. In the field the input's own text is transparent and a text is drawn over it with the same words, in the same font and at the same line height; a bold run is drawn in the page's bold face and tracked back to the width the input's text has. On the page, in the PNG and in the PDF a bold run is `weight: 700`. The Markdown writes it as `**…**` and reads that back; a paste of rich text or of Markdown brings its bold in; asterisks that are typed are characters. Bold is switched over the selection by ⌘B or by a named button, and each switch is a step of the store's history of its own.
- **Why**: everything that reads the summary as words goes on reading one string, a résumé from before reads as plain (REQ-27), and the page and the exports needed runs at a weight and nothing more. The caret, the selection and the input method are the platform's own, which is what makes the field feel like every other one; they cannot be drawn by the app to that standard.
- **Alternatives**: the marks kept in the string, as `**` (set aside: everything that reads the summary would parse it, the sample and old files would have to be told apart from it, and typed asterisks would make bold). `nsh/base`'s `RichEditor`, whose document has marks (set aside without a trial: the summary would be a second model, of nodes and marks, to keep equal to `summary` and `summaryBold` in every export, with a history of its own to keep equal to the store's; it is the way to look at first if more texts come to be set in bold). A bold made by a shadow, which changes no width (set aside: a text inside a text ignores `textShadow`). A caret and a selection drawn by the app over an input that draws nothing (set aside: they would follow no input method).
- **Consequences**: the field's line height is 15 points, the font's own, and cannot follow a style. In the field a bold run is the bold face squeezed to the width of the plain one, a hair tighter than on the page, where it takes its own width: a line may break at another word on the page than in the field. On macOS, in a window that is not in front, the selection is the platform's opaque gray and the selected words are under it until the window is in front again; a picture of the selection on that target can be taken only with `--foreground`. ⌘B no longer toggles the fields panel. While an input method is at work the field shows what it is making where the composition stands, and the summary takes it only when it is committed on macOS; a browser reports each step of it as typed, so there the summary holds the text of a composition in progress, as every other field of the app does. Asterisks in the other fields are characters, the Markdown drops `**` in the records, and a PDF's bold words are not read as bold.

### D21 · A rich text is the résumé's own shape, and its field is `nsh/base`'s `RichEditor` under the résumé's one history

- **Status**: active.
- **When**: 2026-12-06, the day of D20, from the V1.1 update plan (`.workflow/v1.1/update.md`), on NSH 0.8.1 (D22).
- **Context**: the plan widens REQ-20 to bold, italic, underline, links and lists, in the summary, a description and a note, seen in the field as on the page and with the caret, the selection, the input method and the keys of a field of the platform's. D20's text over an input can follow none of them but bold, and locks the line height to the font's own. The page, the PNG and the PDF already drew an italic, an underline and a link; the Markdown did not.
- **Decision**: a rich text is `RichText` (`src/domain/rich.ts`): blocks of runs, a run words with `bold`, `italic`, `underline` and `link`, a block a paragraph or an item of a bullet list up to two levels deep. It is the résumé's own shape. The summary, a record's `description` and a school's `notes` are one, and the editor's document is made from it and read back into it in that file alone. The field is `RichTextField` over `nsh/base`'s `RichEditor`, cut to paragraphs and the four marks, with bullet lists where the text is one of points; the starter kit's rules that make marks as they are typed are off, so what is typed is typed (D20's rule, kept). The editor has no history: while the field has the focus, ⌘Z and ⇧⌘Z are the store's undo and redo, and the editor's document follows them, its selection going with the words. A change whose words are the same — a mark, a list, a level — is a step apart from the typing. A link is kept only where the `openUrl` capability opens one: `https`, `http` and `mailto`.
- **Why**: a user undoes one résumé, not a field: two histories, the editor's and the store's, step over each other, whichever is merged into which. The app's own shape keeps the layout, the files and the importer out of the editor, and a file from before reads into it: a string with `summaryBold` beside it, a list of strings, a note that was a string.
- **Alternatives**: D20's field, drawn on for an italic, a line and a link (set aside by the plan: a caret cannot follow a slant, and a link is not a glyph). The editor's own history, finer while the field has the focus and given to the résumé's when it loses it or after a pause (set aside without a trial: the plan asked for a prototype first, and the one way that was tried holds the caret and the selection through an undo made outside the field). The marks kept in the string, as `**` (set aside, as in D20).
- **Consequences**: the [app tests](../src/app.test.tsx) cover editing, paste, selection, formatting and shortcuts. The host-specific indentation is in `classesOf` in `RichTextField.tsx`. Position and selection mapping are exercised in [the rich-text tests](../src/domain/rich.test.ts). 2026-12-07: the editor's schema lets a list go as deep as it likes, where the résumé keeps two levels, so the field keeps it to two: Tab and Shift-Tab are the field's keys in a text of points, bound before the editor's own, which would sink a point a third level deep that saved as the second; and a pasted list deeper than two is read as two, the document made again from the résumé. 2026-12-11: an empty text of points opens as a paragraph, not as one empty item of a list — a new record's description began with a point the user had not asked for — and the list is the writer's to make with the tool or the key; the field's list, its depths and its keys stand.

### D22 · The app is on NSH 0.8.1, and shares through `nsh-extra`

- **Status**: active.
- **When**: 2026-12-06, before the rich text of V1.1 (D21). From the V1.1 update plan, `.workflow/v1.1/update.md`.
- **Context**: the app was built on NSH 0.7.2 (D1). The rich text the plan asks for is `nsh/base`'s `RichEditor` as 0.8 made it: a Chinese input method's composition and caret mended (#3338, #3394), and an edit that walks the changed blocks only (#3826, #3983, #4007). 0.8.0 moves `Share` out of `nsh` into the `nsh-extra` module (#3529), quits an app without `<Window>` scenes when its window closes, on macOS too (#3283), stops dimming the window under a desktop alert and focuses a dialog's first control (#3738, #3719), and fails a build on an import nothing resolves (#3425).
- **Decision**: the toolchain is 0.8.1, the patch on 0.8.0, installed with the official installer and the version named (`NSH_VERSION=v0.8.1`). The app depends on `nsh-extra` for `share` alone: `nsh add nsh-extra --features share` wrote `nsh.json`'s `dependencies` and `nsh.lock`, and `Share` is imported from `nsh-extra`, its JS API being unchanged.
- **Why**: `RichEditor` is what D21 builds on. Of what 0.8.0 breaks, one is an import in a file, and the others are a window's close and a dialog's focus, which the tests ask of a real host.
- **Alternatives**: staying on 0.7.2 with the text drawn over an input (D20; set aside by the plan: it cannot follow an italic, a link or a list, and it locks the line height to the font's own). `nsh-extra` with more turned on than `share` (set aside: `share` is all the app reaches, and `"share": true` in `capabilities` says the same).
- **Consequences**: `nsh check` builds the crate. Real targets build a host that contains the module. Only `src/platform/share.ts` imports it so standalone tests can load the rest of the platform module. Build prerequisites are in [AGENTS.md](../AGENTS.md).

### D23 · Tests specify observable behavior; docs explain why

- **Status**: active. Updated 2026-12-06.
- **When**: 2026-12-06, after the documentation and test audit. Updated to reflect the new balance.
- **Context**: the regression journal and layout overview repeated rules that NSH tests could verify. Module docs described implementation details that tests already covered.
- **Decision**:
  - **Tests** verify *what* the code does: behavior, edge cases, regression prevention.
  - **Docs** explain *why* it works that way: design rationale, alternatives considered, consequences, when to change.
- **Why**:
  - Assertions run against the current app. A duplicate description can stay unchanged through a regression.
  - Developers need to understand design intent, not just behavior.
  - Document duplication creates maintenance burden and drift.
- **Alternatives**: keep a separate journal and overview alongside the same tests.
- **Consequences**:
  - Module docs reference tests for behavioral verification.
  - `DECISION.md` holds architectural rationale.
  - `implementation.md` holds current status without behavioral detail.
  - 2026-12-06: `implementation.md` is removed. Its figures had fallen behind the code on the day it was last updated, and nothing pointed to it but the line above. The tests are the status.
  - Agents learn from `DECISION.md` and code comments; verify from tests.

### D24 · The landing page is a web project of its own, under `landing/`, whose window is a picture of the app

- **Status**: active.
- **When**: 2026-12-07.
- **Context**: The site had been one HTML file holding three design studies, where each change was made three times over in string templates. One of them was chosen to become the site. merit has no npm ([AGENTS.md](../AGENTS.md)); a site with a route, server rendering and link previews is quickest on a web framework. The user chose TanStack Start over Next.js. Where the site is hosted has not been decided.
- **Decision**:
  - `landing/` is a project of its own: TanStack Start on Vite, React 19, Tailwind 4 and TypeScript in strict mode, checked with oxlint, tested with `bun test`, managed by bun. Its npm packages are the landing's alone: the root `tsconfig.json` excludes `landing/`, so `nsh check` never reads it. `nsh test` has no exclusion: it takes every `*.test.ts` and `*.test.tsx` under the repository root, so the site's tests are `*.spec.ts`, which `bun test` runs as well.
  - The editor window of the first screen is neither the app running nor a picture of it. It is the app's layout ported to TypeScript and the app's interface drawn in a 1440×900 space (`landing/src/window/`), kept true to the app by measuring it against captures of the app.
  - The templates the site shows are laid out by that ported layout while the page is looked at, not taken from stored pictures.
  - The site's icons are read from the app's `assets/icons` by a script; no icon package is added.
  - The site is tied to no host: `vite build` leaves what TanStack Start makes by itself (`dist/`). A host's adapter is added when a host is chosen.
- **Why**: One page to change instead of three. A port draws the app at any size, without an image's weight, and it can play. The app's own modules cannot be imported outside NSH (they import the runtime, D1). Pages laid out live are the app's layout itself, as sharp as the screen at any zoom, and there is no picture to make again at each change: the window already draws that way on every platform.
- **Alternatives**: Keeping one HTML file (every change times three, and nothing is a component). Showing the app's web build in a frame (the app's whole runtime for one picture, and not a part of the page's markup). Storing each template as a WebP made on macOS (a picture to make again whenever the layout changes, and soft when zoomed). Next.js (the user's choice was TanStack). Hosting on Cloudflare as a Worker, which the first scaffold assumed from the user's other site: nobody had asked for a host.
- **Consequences**:
  - Two toolchains in one repository. The app's rules in [AGENTS.md](../AGENTS.md) hold for the app; [landing/AGENTS.md](../landing/AGENTS.md) holds the site's.
  - The ported layout is a copy of `src/layout`. `compose.ts` reads the runtime for its messages, which the landing cannot import, so it is brought over by hand: a change there is not followed here by itself. `landing/AGENTS.md` says how to bring it and how to compare the window with the app again.
  - How the app's host snaps a page's text to the screen is NSH's, not in the app's source. The window follows what was read off the app by measurement, at the zoom it shows (a page in view whole), and at 110% and 125% for a frame that brings the page closer.
  - 2026-12-09: Cloudflare Workers was chosen for hosting (`merit.onionl.dev`), recorded in D33.

### D25 · A density is read off the style's numbers, not kept beside them

- **Status**: active.
- **When**: 2026-12-07.
- **Context**: REQ-21 asks for three densities — loose, standard, compact — that set body size, line spacing, section spacing and the page margin together, stay highlighted while every number is within 15% of that density, and undo as one step. A sketch of the requirement stored a `density` on the style beside the four numbers, named the spacing and the margin as fields of their own, and drafted `14 / 1.6 / 24 / 25 mm`, `12 / 1.5 / 20 / 20 mm`, and `11 / 1.4 / 16 / 18 mm`.
- **Decision**: The four numbers are the style, under the names the résumé already has (`fontSize`, `lineHeight`, `sectionGap`, `margin`). `densityPresets` sets `12 / 1.5 / 20 / 25 mm` (loose), `10.5 / 1.4 / 14 / 18 mm` (standard), and `10 / 1.3 / 10 / 15 mm` (compact), while `defaultStyle` keeps its `48pt` (`16.9mm`) margin for V1 layout continuity. The margin is stored in points, as every margin is. `densityOf` reads which density those numbers are — each within 15% of the preset, and the nearer when two are — or none. Nothing of the density is stored. A press writes the four numbers through `edit.style` with no coalesce key when any differs from the preset, so the history keeps them as one step, apart from a number typed before it or after it. The font and the accent stay the résumé's (D5).
- **Why**: Reading the highlight off the numbers avoids two sources of truth and keeps old backups migrating cleanly. Anchoring the numbers to established print and résumé typography (10–12pt body text, 1.3–1.5 leading across CJK/Latin, and 15–25mm A4 margins) rather than the PRD draft keeps loose from blowing a sparse one-page résumé to two pages, lets the default `10.5 / 1.4 / 14 / 48pt` style read as `standard` while keeping V1 two-column layout intact, and lets compact pull a mildly overflowing résumé back onto one page without falling below 10pt.
- **Alternatives**: Store `density` on the style and clear it when a number leaves the tolerance (set aside: two sources for one fact, and a backup field that means nothing once the numbers move). Keep the PRD draft numbers `14 / 1.6 / 24 / 25`, `12 / 1.5 / 20 / 20`, `11 / 1.4 / 16 / 18` (set aside: 14pt is a heading size in résumé practice, 12pt already pushes the built-in sample to a second page, and 11pt leaves the default résumé reading as compact). Change `defaultStyle.margin` to `18mm` (`51.02pt`) (set aside: narrows the two-column sample main flow by 4pt, wrapping a header line in PDF round-trip tests and changing the V1 page baseline). A screen hook that owns the match (set aside: the match is a pure function of the style, and the inspector already edits the style through the one history).
- **Consequences**: `coerceResume` and the backup format gain no field; a new résumé (`48pt` margin) reads as `standard` within tolerance and snaps to `18.0mm` if `standard` is explicitly pressed. A density's numbers have to sit inside `styleLimits`, or the reader clamps them and the résumé reads back as no density. The site's window draws the control and starts in `standard`.

### D26 · One-page fitting steps down to fixed readability bounds and stores nothing beside the style

- **Status**: active (amended 2026-12-07 for contextual trigger & best-effort tightening).
- **When**: 2026-12-07.
- **Context**: REQ-22 asks for a two-page sparse notice (when page 2 fill is below 30%) and a single-click action that fits a mildly overflowing résumé onto one A4 page in strict order — margin, section gap, line spacing, body size — without crushing long résumés past readability or losing single-step undo. A draft task sketched adding `minFontSize`, `minLineHeight`, `minSectionSpacing`, and `minPageMargin` fields to `ResumeStyle` and adding a permanent inspector button, while initial strict rollback left oversized styles (e.g., `14pt / 1.9` spanning 4 pages) unchanged when 1 page missed by 1 line.
- **Decision**:
  - `readabilityLimits` (`9pt` body, `1.2` leading, `8pt` section gap, `12mm` margin) lives in `src/domain/resume.ts` as a policy constant strictly inside `styleLimits` and tighter than `densityPresets.compact` (`10 / 1.3 / 10 / 15mm`). Nothing of it is persisted on `ResumeStyle`.
  - `analyzePages` and `optimizeToOnePage` live in `src/layout/pageAnalysis.ts` over `layoutResume` (`D3`), ignore full-page background fills (such as `twocolumn`'s tinted sidebar band), never loosen an axis a user already set tighter than `readabilityLimits`, and apply `readabilityLimits` as a best-effort step (reporting remaining overflow lines) whenever one page cannot be reached within limits yet tightening measurably reduces page count or page-2 overflow.
  - The right inspector stays limited to density presets and precise numeric controls (`D25`); one-page fitting is offered contextually in the preview's sparse-page notice banner (`totalPages === 2`, `< 30%` fill, and style has headroom above `readabilityLimits`). `editorState` holds shared `laid` and `analysis` for preview, status bar, and inspector, plus transient `onePageNotice` (tracking overflow lines once at limits) and `sparseDismissed` so both survive window breakpoint remounts.
- **Why**: Keeping a permanent one-page button beside `Loose / Standard / Compact` duplicates `Compact` on long multi-page résumés and sets false expectations, whereas strict all-or-nothing rollback leaves users on inflated settings instead of bringing them within 1–3 lines of one page. Surface-scoping to mild two-page overflows makes the minimal-sacrifice tightening (`margin -> sectionGap -> lineHeight -> fontSize`) count without cluttering the inspector.
- **Alternatives**: Store min limits inside `ResumeStyle` (set aside: schema/backup churn). Reuse `styleLimits.min` (`8.5pt / 1.15 / 6pt / 28pt`) or reject partial tightening altogether (set aside: either sacrifices legibility or does nothing when 1 line remains). Keep a permanent inspector card (set aside: redundant with density presets on 3–4 page drafts).
- **Consequences**: `coerceResume` and backups stay unchanged (`BACKUP_VERSION = 1`). Every applied adjustment emits one uncoalesced `edit.style` step (and zero steps when already at/below `readabilityLimits`). [Page analysis tests](../src/layout/pageAnalysis.test.ts) and [app tests](../src/app.test.tsx) verify priority order, partial tightening, `twocolumn` fill detection, undo, and live overflow tracking.

### D27 · A module of the user's own is a section of the résumé, in one of the two shapes its sections already take

- **Status**: active.
- **When**: 2026-12-07, from the V1.1 requirement REQ-23 (the draft task beside it carried the same ask in a different shape).
- **Context**: REQ-23 asks for modules the user adds themselves — a text in paragraphs, or records they add, edit, move and remove — that do everything a section does: the drag order, the eye's hiding, the name on its title row, and deleting by a toast with a way back and no confirmation. D19 had made the order, the hiding and the names fields of the résumé, and left "a module of the user's own" out of V1.
- **Decision**: the user's modules live in `resume.custom`: an id, a kind (`text` or `list`), the user's `title`, and the text's `content` (a rich text, D21) or the records' list. Each kind takes the shape a section of that kind already has: a text like the summary, a record like a project's — name, role, start, end, current, points — without a link. Their place and their hiding ride the résumé's own `sectionOrder` and `hidden`, the key widened to `SectionKey`: a built-in by its name, a module of the user's by its id. The name is the module's own `title`; `sectionTitles` keeps naming built-ins only, one source for each kind of name. Deleting removes at once, and the toast's way back is a capture-and-write-back: the module, its place in `custom`, in `sectionOrder` and its membership of `hidden` are captured before the removal and written back in one edit — not the résumé's undo, which steps the whole document back and would take back whatever the user typed while the toast stood.
- **Why**: a module with an `order` and a `hidden` of its own would keep the facts D19 gave the résumé twice, and a place kept on the module could not travel through the backups, the Markdown and the templates the way a section's place does. The two shapes let the whole pipeline — empty-checking, titling, dating, points — read a custom record as it reads a project's. The toast's way back is a capture-and-write-back, as the library's restoring of a removed résumé is, for the same reason.
- **Alternatives**: the draft's `CustomModule` carrying its own `hidden` and `order` (set aside: two sources for what D19 made the résumé's). The user's name kept in `sectionTitles` keyed by id (set aside: a name beside a fallback that has to exist anyway — a custom section has none of the app's words to fall back to). Asking before deleting one that has content (set aside: REQ-23 asks for the toast, and a wrong deletion is one press from back). A text module and a list module as two separate arrays (set aside: one list keeps the order, the coercion and the editor reading them together).
- **Consequences**: every table keyed by a section key learned the custom ids: the composition draws a custom section in all six templates, the two-column template's main column; the Markdown writes them in order under the user's name and leaves the hidden and the empty out (the way back in for a heading that names no built-in is REQ-27, not built yet); the coercion dedupes ids at both levels and reads a kind that is no kind as a text; `isModuleEmpty`, `isResumeEmpty` and `dateStyleOf` read them as they read the built-ins, so a résumé whose words live only in its own modules is not blank and its dates follow its words. The library's blank card goes by the same reading. See [backup and migration](../src/domain/resume.test.ts), [the composition tests](../src/layout/compose.test.ts) and [the Markdown round-trip](../src/platform/markdown.test.ts). 2026-12-08: the way back in is built — REQ-27 asks that the modules of the user's own come back from a Markdown file whole — so a second-level heading that names no built-in reads as a section of the user's own, its records under deeper headings a list, its lines otherwise a text; the [Markdown round-trip tests](../src/platform/markdown.test.ts) hold the trip. The order a file's sections stand in is still not kept (D19).

### D28 · The head carries up to four label/value entries of the user's

- **Status**: active.
- **When**: 2026-12-07, from the V1.1 requirement REQ-24, which asks that the basics keep their fixed fields and gain a 补充信息 list: entries the user adds themselves, each a name (标签) and a content (值) — 「微信 / wx_12345」「求职状态 / 随时到岗」「年龄 / 24 岁」 — at most four, editable, removable and reorderable, a pair with a side empty filtered from the rendering, all of them said in the head beside the email and the phone the way each template lays its header out.
- **Context**: D19 kept "fields of the user's" out of V1, and D27 brought the user's modules in as sections; the head itself stayed six fixed fields and a photo. The requirement's examples name habits the fixed fields do not cover, and its cap exists because the head's line is the page's scarcest room.
- **Decision**: `Basics` carries `extras`, at most `EXTRAS_LIMIT` (4) `Entry<Extra>` — a label and a value the user writes. The cap is the model's: `addExtra` refuses a fifth, and `coerceResume` cuts a file's overflow at the reading edge. An extra with nothing in its label or its value is nothing to show: the page, the exports and the Markdown leave it out, and when none renders, the head lays out as if there were none (`isModuleEmpty("basics")` reads it the same way). They ride the contacts line: the one-column templates say them in the one paragraph the head wraps, the two-column gives each its own centered line in the sidebar, after the website. Their words say the résumé's language, as any section's words do (`dateStyleOf`). The Markdown writes each as its own `label：value` line after the ways to reach the person, the colon the résumé's language chooses; the reader claims a labeled line before the first section as an extra — a label holding no colon or separator and starting with no digit, a value anything but a bare `//…` address, whose line still fills the website field as it did. A bullet line and a line mixed with separators read as they always did. The panel draws them in the basics card by hand — two inputs and a per-entry menu are no `FieldDef` — beside the photo row's precedent, and the full head's word (已达到最大条数) stands where the add row was.
- **Why**: the requirement names examples but the set is open-ended — every country's habits would make a fixed field of each, and each fixed field is a row in every template and a column in the coercion; four free pairs cover them without that. The cap keeps the head from outweighing the page. Reading an extra only when both its sides are in keeps a half-written pair off the page while the panel keeps it editable. The Markdown reader claims labeled lines whatever their value reads as because REQ-27 asks the round trip to keep 补充信息 whole — V1.1 data must come back from a Markdown file complete; the idea of claiming only values that read as none of the fixed fields would have dropped exactly those pairs and let their remnants fall into the title.
- **Alternatives**: fixed extra fields, 微信、求职状态 and 年龄 as built-ins (set aside: the ask is open-ended, and a built-in is a row in every template and a column in every reader). A custom-fields builder (set aside: §2.3 of the PRD excludes one). An extra as a section of its own (set aside: they belong to the head, which is always first and never hidden, D19). The reader claiming only labeled lines whose value is no address, phone or email (set aside: it loses precisely the pairs REQ-27 says to keep; the bare-address guard carries the same protection without the loss).
- **Consequences**: `coerceResume` reads a file from before as none, repairs ids, blanks what is no string, keeps a broken object as an empty unrendered pair, and cuts at four; the storage key and `BACKUP_VERSION` stand. A foreign file's "Website: …" line becomes an extra rather than filling the website field — content kept, its place changed. A résumé whose only words are extras is not blank; a file with extras and no name is still refused as unreadable. The landing's window carries the same contacts line and draws the card's add row; its samples keep none. See [backup and migration](../src/domain/resume.test.ts), [the composition tests](../src/layout/compose.test.ts), [the Markdown round-trip](../src/platform/markdown.test.ts) and [the editing tests](../src/editor/edit.test.ts).

### D29 · The head's photo is its resume's to show, and every template draws it at one size

- **Status**: narrowed by D35 (2026-12-11): the photo's height stays one across the templates, and a card's width now follows the picture's own shape instead of cropping it square. The switch, the hidden photo and the uniform height stand.
- **When**: 2026-12-08, from the V1.1 requirement REQ-25, which asks for a switch that shows or hides the head's photo — the photo's data staying whatever it says — and for every template to draw the photo while it is shown: 补齐此前不渲染头像的模板（serif、minimal），在模板间切换头像不消失不变形，上传后居中裁为方形、比例不规则时按短边裁，尺寸在各模板头部统一。The PRD's acceptance for it (§5, 6) asks the inspector to carry the switch and every template a steady layout with the photo on and off. Its §6 defers 裁剪与比例调整 — the user's own adjusting of the crop — which stays out; the automatic centered crop is REQ-25's, and is built.
- **Context**: V1 kept the photo whole and stretched it into whatever box a template drew — a 62×78 card in classic and swiss, a 56-point circle in timeline, a 64-point circle in twocolumn — and serif and minimal drew none at all, so a photo vanished when its résumé moved to one of them, which the requirement names as the bug. The photos a résumé keeps are data URLs of any aspect: picked at the picture's own shape (D17), or read out of a file's portrait.
- **Decision**:
  - `Basics.showAvatar` says whether the head draws the photo it keeps. A résumé starts with it true; a file from before the switch, and one that holds no boolean, reads as shown (`coerceResume`), and a `false` is kept whole. The storage key and `BACKUP_VERSION = 1` stand: the reader was taught the prior shape, as D28's extras were.
  - Every template draws the photo in one box of 64×64 points — classic and swiss as a rounded card (radius 4 and 3), timeline and minimal as a circle, serif as a card hung centered over its centered name, twocolumn's in its sidebar as it did. A left-aligned head's words stand beside the photo at 76 points from the margin (the gap 14→12 keeps classic's and swiss's text column as wide as it was); a centered head's stand under the photo.
  - The photo fills its box with its centered piece, bounded by its shorter side — `coverIn` in `src/layout/picture.ts`, which reads the picture's size from the head of its data URL (PNG, JPEG), plain TypeScript and no canvas — and the three painters of a page share that rule (D3): the preview draws with `objectFit: cover`, the PNG painter and the PDF writer with the nine-argument `drawImage`. Where the size cannot be read — GIF, WebP, SVG, a damaged URL — the picture is drawn whole, as it was drawn before: a deliberate fallback, not an oversight.
  - The switch stands once, on a row at the top of the inspector's style card, dimmed while there is none. The photo row of the fields panel keeps only the ways to change the photo; 2026-12-08: it also carried the switch, and the two read as one control drawn twice, so the left one was taken away (the user's ask). A photo picked arrives shown, in one step of the history (`pickAvatar`), for the pick is one action.
- **Why**: the uniform box is what makes the switch truthful — a photo that changed shape or vanished with the template read as lost. Cropping at draw time rather than at pick or import keeps one rule for photos already in libraries, photos read back from files, and photos still to come; needs no canvas, so a headless run lays out the same pages a drawing host draws; and keeps the photo's bytes whole, which REQ-25 asks twice — hiding must not lose them, and the way back is the switch. The short-side crop is read from the picture's own head because the box is square from now on: the two requirements (居中裁方、尺寸统一) meet in one rectangle.
- **Alternatives**: each template keeps its own box (set aside: the uniform size and the square crop would stretch one or the other — and "uniform" was already not true in V1, three shapes standing beside each other). Crop the stored bytes at pick and import (set aside: it needs a canvas, which headless runs and a host without one do not draw into; photos read back from files and photos already in libraries would keep the old shape; and the photo's data must survive the switch whole). Store the crop on `Basics` beside the photo (set aside: a second fact the box and the bytes already decide). The requirement's first sketch — a `showAvatar` on a basics type beside a new `avatar.ts` of crop helpers (set aside with the sketch's shape: the model and the painters already had the places the field and the crop belong).
- **Consequences**: classic and swiss print a square card where they printed a 4:5 one, and timeline's circle is a size larger: the templates' pages change, and the tour's pictures of them change with them — no committed test pinned the photo's geometry (the PDF round-trip tests clear the avatar). A photo of another shape than its box is centered now where it was stretched: one picked to fit classic's 4:5 card reads differently, and better. serif's head grows about 72 points and minimal's words stand beside a photo: a résumé full to its last line in serif may spill to a second page. `coverIn` sits under `src/layout/`, the direction the platform already reads it from. The landing's window carries the same switch, boxes and crop, ported in the same change, and its `og.jpg` was drawn again from the changed first screen. See [backup and migration](../src/domain/resume.test.ts), [the editing tests](../src/editor/edit.test.ts), [the composition tests](../src/layout/compose.test.ts), [the crop's tests](../src/layout/picture.test.ts), [the app tests](../src/app.test.tsx) and the landing's [layout.spec.ts](../../landing/src/window/layout.spec.ts).

### D30 · Three more templates: two one-column looks and a second side-column arrangement

- **Status**: active.
- **When**: 2026-12-08, from the V1.1 requirement REQ-26 and the task beside it, on the working plan the run carries.
- **Context**: REQ-26 asks, on top of the six templates V1 shipped, for three more for general, non-technical job seekers and the habits of applying in China: 紧凑校招 / 通用商务型, a dense single column under a clear head separation for new graduates and ordinary posts; 现代页眉名片型, a head set off by restrained emphasis over a single flow, steady for the systems that sort applications to read; and 非对称侧栏信息卡型, a narrow column of about a third holding the photo, the ways to reach the person, skills and languages, beside a main column of about two thirds holding the summary and the core experience, so a résumé with little in it still fills its page. Its general constraints say each must carry every module, the modules of the user's own, the head's extras, the inline marks, the photo's switch, the dark preview and A4 pagination, and that a switch of template keeps everything.
- **Decision**: the three are registered in the résumé's template list as `compact-career`, `modern-header` and `asymmetric-sidebar`, each with its own starting font and accent. The two single-column ones are Looks in `compose.ts`'s table, like the five before them. The third is a second side-column arrangement beside `twocolumn`'s: the narrow column holds the photo, the contacts, the head's extras, skills and languages, and the main column the name, the summary, the records and the modules of the user's own — certificates among what the person did, where `twocolumn` puts them in the narrow column. The layout tests walk every template through the same pages, so a template is its own from the day it is registered.
- **Why**: the three answer habits the first six do not: a first résumé wants to fit one page and reads best dense and regular; a common application wants one distinguishing mark, and a mark made of rules and type keeps the words text for a reader that parses them; and a résumé early in a career wants a page that looks whole without padding. The constraint "everything carries" costs nothing new — each template draws through the same engine and the same sections — so the tests, not a promise per template, hold it.
- **Alternatives**: a `src/layout/templates/` folder of one file per template with a design note beside each (set aside: D3 keeps one layout in one engine, and D12/D23 layer the reasons — the Look's comment and this entry say why, the tests say what). Stored thumbnail pictures (set aside: the choosers lay the sample out live, and a stored picture grows stale with the layout). Giving the asymmetric arrangement its own full-height tinted band like `twocolumn`'s (set aside for now: the requirement's 信息卡 asks for cards, not a band; the cards come with their own tests).
- **Consequences**: everything that walks `templateIds` walks nine: both dictionaries' names and descriptions, the gallery, the layout tests, the PDF's font test and the app's chooser tests included. The photo keeps its one 64×64 box in the three (D29); the asymmetric template centers it in its narrow column as `twocolumn` does, and its narrow-column cards cut between their lines when one is taller than a page, so nothing runs past a page's edge. A template the app does not know still reads back as `classic` at the coercion edge, as before. The narrow main column reaches the PDF reader's wrap reconstruction where the six wider ones did not: a record line that breaks inside the school's field reads back whole when no time is said under the words the column left out (`markdown.ts`'s school tail goes on the field; a school's name is owed its own dates, so a name with them under it — of one word or two, in any language — starts the next school), and the wrap gap a line may leave at its column's edge is the body's eight (`office.ts`), both held by the [document reader tests](../src/platform/office.test.ts) walking the round trip over every template. The landing's ported layout takes the three over in the same change, names and count included (D24). See [the composition tests](../src/layout/compose.test.ts), [the gallery](../src/dev/gallery.test.tsx) and [backup and migration](../src/domain/resume.test.ts).

### D31 · The desktops export through the system's save panel, in the app's own Rust

- **Status**: active.
- **When**: 2026-12-08.
- **Context**: on the desktops an export was written into the app's `Exports` folder and then handed to the system's share sheet (`D22`), which opened a popover of AirDrop, Mail, Messages and Copy over the résumé. The user asked for the save panel they knew from other Mac apps — `NSSavePanel`, where the file's name and folder are chosen. NSH 0.8.1 exposes no save dialog to TSX: `Picker` opens files and images, and `nsh-extra`'s `Share` is the share sheet. Its Rust side has `pick_save_path` with a `SaveDialog` (`nsh_core::file_dialog`), and the docs say these services are Rust's alone.
- **Decision**: the app has one nshm crate of its own, `ext/merit-native`, listed in `nsh.json`'s `dependencies` and imported from TSX as `merit-native`. Its `SavePanel.save(title, buttonLabel, files)` shows the system's save dialog with the first file's name and extension, then writes every file where the user chose: the first under the chosen name, a set's others beside it under their own names, numbered `2`, `3`, … while a file is there. It resolves with the paths, or `{ cancelled: true }` when the dialog is closed; a cancelled dialog writes nothing. `src/platform/savePanel.ts` is the only importer, kept out of `files.ts` as `share.ts` is, so unit tests need not load a native module.
- **Why**: the save panel is the platform's own answer to "where does this go" — a folder the user knows, the Finder's sidebar, a name field — and it needs no capability because its answer is the user's own choice. A TSX-only save dialog could offer a name and a fixed folder at best: `fs` is granted under `${dataDir}` only, and `Picker` cannot pick a destination folder. Rust is the only way to the platform's panel, and NSH's `pick_save_path` keeps that Rust small: no AppKit types, one awaited dialog and one write. Writing the bytes in Rust also keeps the chosen folder outside the app's sandbox grant, where TSX could not write it.
- **Alternatives**: keep the share sheet (`D22`; set aside: the user asked for the save panel, and the popover stands over the résumé after every export). A save panel from TSX with a name and a list of known folders (set aside: no folder picker, more `fs` grants, and a dialog the app draws is not the system's). AppKit's `NSSavePanel` directly in the crate (set aside: `pick_save_path` is NSH's own, tested on every desktop, and the crate needs no objc2 or platform code). Showing the share sheet after the save panel (set aside: the toast keeps a "分享…" action for the times the user wants to send the file on, and the panel already put it where they wanted).
- **Consequences**: `nsh.json` and `nsh.lock` name a local nshm, so a build now compiles one small Rust crate (cached in `~/.nsh/builds`); the roots' `AGENTS.md` says so. On a platform with no save dialog — headless tests, a desktop whose portal cannot show one — `saveWithPanel` throws and `give` falls back to the app's `Exports` folder, then offers the share sheet as before. The web keeps `files.download` and its ZIP of several files. A PNG set saved through the panel is written as separate files beside the first instead of being zipped; only the browser's several-download prompt made the ZIP. The app's Rust is its own decision (D12): the crate is listed under `ext/`, not at the repository root. See [the delivery tests](../src/platform/exports.test.ts), [the app's export test](../src/app.test.tsx) and the crate's `cargo test`.

### D32 · A PDF of the app's own says its template and its sections' shape beside its pages, and takes them back

- **Status**: active.
- **When**: 2026-12-09, from the user's question: an exported PDF imported back came home without its template, and could the file carry it.
- **Context**: the PDF export writes drawn pages only (REQ-13 keeps imports to the content), so a résumé's own PDF read back as a new résumé in `classic` with the starting style: what the words cannot say — the template, the style, the sections' order and hiding, whether the photo is shown — was lost, though every word came back ([the round-trip test](../src/platform/office.test.ts)). The JSON backup carries all of it, but is for keeping, not for sending; the Markdown carries the words and no more.
- **Decision**: the PDF's Info dictionary carries one custom key, `/Merit`, a hex string of the JSON of what the pages cannot say: `pdfEnvelopeOf(resume)` — the template, the style, `sectionOrderOf`, `hidden`, `showAvatar`, under `format: "merit-resume-pdf"` and a version. `exportPdf` takes the envelope as a last argument and `makeExport` passes it; `pdfToMarkdown` still returns only the words, and `meritInPdf` reads the envelope out, so the reader of words and the reader of the envelope are separate calls. On the way in, `importBytes` gives the envelope to `fromMarkdown`, which lays its fields beside what the words made before `coerceResume` reads the whole — so a field the envelope does not say falls back to what the words say, and the coercion that guards every file guards this one too. A file with no envelope, a broken one, or one of another `format` reads as any PDF does.
- **Why**: content stays in one place, the pages' words, so the envelope and the words cannot fall apart — the envelope carries only what the words cannot carry. The key sits in the Info dictionary every PDF has and every reader ignores keys it does not know, so an employer's reader sees nothing and a file that passes through another tool keeps or loses it whole. `coerceResume` already clamps and validates every field the envelope names, so the reading edge needs no new guard.
- **Alternatives**: the whole backup inside the key (set aside: the words would live in two places, and an old envelope could stand over new words). A PDF embedded-file attachment holding the backup (set aside: more code, and attachments are stripped more often than the Info dictionary). Invisible text on the page (set aside: the app's own reader would read it as words). Nothing (set aside: the user asked for the way back).
- **Consequences**: a PDF the app exports imports back as the résumé it left as, template, style, order, hiding and the photo's switch with it ([the round-trip tests](../src/platform/office.test.ts)); the envelope adds about a kilobyte. A file re-saved or printed by another tool may lose the key and reads as before — the words are not lost with it. A résumé whose built-in sections have names of the user's still brings those headings back as sections of the user's own (D27): the envelope does not remap headings, which `parseMarkdown` matches by its own table. The envelope is the résumé's shape, not a new format: no `DataProblem` kind, no version of storage, and `BACKUP_VERSION` stands.

### D33 · The landing page is hosted on Cloudflare Workers

- **Status**: active.
- **When**: 2026-12-09, when the user deployed the site at `https://merit.onionl.dev` and brought the Cloudflare setup into `landing/`.
- **Context**: D24 left `landing/` unattached to a host until one was chosen. The site was deployed live as a Cloudflare Worker at `merit.onionl.dev`.
- **Decision**: `landing/` deploys to Cloudflare Workers (`merit` in `landing/wrangler.jsonc`, `main` set to `@tanstack/react-start/server-entry` with `nodejs_compat`). `landing/vite.config.ts` loads `cloudflare({ viteEnvironment: { name: "ssr" } })` as its first plugin from `@cloudflare/vite-plugin` pinned to `1.72.1`, with `wrangler` in `devDependencies`.
- **Why**: TanStack Start on Vite builds and previews cleanly for Cloudflare Workers through `@cloudflare/vite-plugin`. Pinning `@cloudflare/vite-plugin` to `1.72.1` (1.x) matches the tested plugin and `wrangler.jsonc` setup and avoids breaking configuration format changes in 2.x.
- **Alternatives**: Keeping `landing/` without a host adapter (set aside: the site is now live on Cloudflare Workers and needs reproducible builds and `wrangler deploy` from the repository). Upgrading `@cloudflare/vite-plugin` to 2.x (set aside: 2.x introduces a different configuration format).
- **Consequences**: `landing/package.json` and `landing/bun.lock` include `@cloudflare/vite-plugin@1.72.1` and `wrangler` as `devDependencies`. `bun run build` prepares the Worker output and `bunx wrangler deploy` publishes updates to `merit.onionl.dev`. [landing/AGENTS.md](../landing/AGENTS.md) records the deploy command and `.wrangler` stays ignored.

### D34 · Skills is one rich text, not a list of records

- **Status**: active.
- **When**: 2026-12-11, from the user's ask on the editor's panel: the skills section showed one row a skill — a bullet, a name cut short, a level — and the user asked for one rich text instead, as the summary is.
- **Context**: the eight modules took two shapes: the head, the summary and (since D27) a module of the user's own as a text, and the other six as lists of records. Skills was a list of `Entry<Skill>`, each a name and an optional level, drawn a bullet a line on the page and a row in the panel — a row that cut the name and asked for an add press for every line. A résumé's skills are written as a block of lines, often a category and what it holds, and the list's shape made that block a stack of records.
- **Decision**:
  - `Resume.skills` is a `RichText`, as `summary` is (D21). It leaves `listModules`, so the panel shows no row, no grip and no add press for it, and no `Skill` record is read or written; it stays in `orderedModules`, so its place, its hiding and its name are the user's as any section's (D19).
  - The panel draws it in one card with the field a record's points use: a Return is a paragraph, the toolbar makes bold, italic, underline and links, and the list it offers is the editor's — a line can be a point, two levels deep, and indented or not, as in a description. The page draws each block as a paragraph, or as a point where a block is one. `twocolumn` and `asymmetric-sidebar` keep skills in their side column, as the block it is.
  - A file from before the text is read as points: each record's name, and its level after a dash, as the page printed them. `coerceResume` keeps a damaged one as the text it says. The Markdown export writes the section's blocks as paragraphs and points; the reader reads a `## Skills` section the same way, a bullet as a point.
- **Why**: a résumé's skills are prose in lines, and the user writes them as one thing; a record a skill meant a row to open, a name to cut and a drag to order, for words the page sets as a block. The summary's field already holds paragraphs with marks and one history (D21), so the section costs the panel a card and the model a type, and every export, template and reader already walks a rich text.
- **Alternatives**: keep the records and edit them through one multi-line field, a line a record (set aside: the field would write a list it did not show — no marks, no paragraph, and a line is still a record). Keep a level a skill (set aside: the level belongs in the line the user writes; nothing on the page draws it apart). Make skills a text without lists, as the summary (set aside: the user asked for the list buttons a record's field has; a line is a point where the writer makes one).
- **Consequences**: a résumé saved or backed up before this reads back with skills as points of `name — level`; its level is words now, not a field. A point is a line of the page as any point is, and each of the old records comes back as one: the page's line breaks are the page's, so the PDF round trip keeps every word but reads a wrapped line as two (the round-trip test compares the words). A section's count is no longer shown for skills, and a hidden skills section is one the user can still hide and name. The landing's window carries its own copy of the model and the layout (D24). See [backup and migration](../src/domain/resume.test.ts), [the Markdown round trip](../src/platform/markdown.test.ts), [the composition tests](../src/layout/compose.test.ts), [the document reader's round trip](../src/platform/office.test.ts) and [the app tests](../src/app.test.tsx).

### D35 · A card draws the head's photo in its own shape, and a circle still trims it to its square

- **Status**: active.
- **When**: 2026-12-11, from the user's note on a portrait in a card template: 图片被裁成正方形，但是原本证件照就不可能是正方形.
- **Context**: D29 gave every template one 64×64 box and drew the photo as the centered piece that fills it, so a résumé looked the same in every template and a photo never stretched. The photos a résumé keeps are picked at their own shape (D17) or read from a file, and an ID photo is a portrait — three by four, or five by seven — so the square box cut its sides away and left a face that filled the frame.
- **Decision**: the photo's height stays 64 points in every template. Where a template draws it as a card — classic, serif, swiss, compact-career, modern-header — the width follows the picture's own shape, between 40 and 96 points, and the words beside it start 12 points past that width. A picture whose size cannot be read from its head — a format the app does not size — is drawn in the square the template keeps, as before. Where a template draws it as a circle — minimal, timeline, and the side photos of twocolumn and asymmetric-sidebar — the box stays 64×64 and still takes the centered piece, for a circle of another shape is an ellipse. The painters are unchanged (D3): a box of the picture's own shape takes the whole of it, and a square box still trims.
- **Why**: the square was the crop's cause, not a size the page needed. A portrait drawn at 64 high and as wide as it is keeps the face and the shoulders the picture has, and a head's line has room for it; the circle templates' crop is the shape they draw, and a portrait in them was never square either. The uniform height keeps the switch and a template change steady, which is what D29 was for.
- **Alternatives**: draw the whole picture inside the 64×64 box, centered (set aside: the empty strip beside it reads as a mistake, and the head places a square the picture does not fill). One width for every picture's shape (set aside: a landscape shortens the height or a portrait widens the head past the line the name needs). Keep D29's square crop and let the user adjust the crop by hand (set aside: no cropping is asked for; the picture already has its shape).
- **Consequences**: a portrait in a card template is narrower than it was — 48 points at three by four — and the head's words start at 60 points from the margin rather than 76; a square photo is drawn as it was. A landscape photo widens the head, up to 96 points, and its words move right with it. A circle template still crops, so a portrait there is still cut, now clearly by the circle rather than by a square box. The landing's own picture is square, so its window and template pages do not move, and its port still draws the square box (D24); a non-square photo would show the difference there. See [the composition tests](../src/layout/compose.test.ts), [the picture's shape](../src/layout/picture.test.ts) and [the app's photo test](../src/app.test.tsx).

### D36 · A list is a bullet's or one that numbers its items

- **Status**: active.
- **When**: 2026-12-13, from the user's ask for the formatting a screenshot of another editor showed, its numbered list among the rest.
- **Context**: D21's rich text had one list: `bullet: true` marked an item, two levels deep, and the page drew the template's mark for it (`•`, `–`) and the Markdown a `- `. An editor a résumé is written in offers a numbered list beside the bulleted one, and a résumé's points are often a sequence — a method's steps, a job's ranked results — where the number is the writer's meaning, not decoration.
- **Decision**:
  - `RichBlock` names its list instead of saying it is a bullet: `list: "bullet" | "ordered"`, with `level` as before. A file that says `bullet: true` reads as the bullet it was, at the reading edge (`richOfJson`); nothing else of the shape changes.
  - The number is the list's, not the words': `numbersOf` (`src/domain/rich.ts`) gives each item of a numbered list the number it is drawn under — from 1, a list inside an item counting its own from 1 again, and a list ending where a block of the other kind or no list at all stands. The page, the PNG, the PDF and the Markdown read their marks from it; a block with nothing in it holds its place in the count. A list a level deep is lettered (`a.`, `b.`), as the field's editor draws a numbered list inside an item — the page is the field's picture — and the Markdown writes `1.` there, having no letters of its own.
  - The editor's document holds a numbered list as `orderedList`, and the field offers the starter kit's ordered list with its keys where it offers the bulleted one, so a paste of either stays the list it was and the field shows the number the page draws. The document is read back through the same two lists (`docOf`, `richOfDoc`).
  - The Markdown writes an item under `1. ` and reads `1.`, `1)` and `2.` as a numbered list, at the depth an item indented two spaces under the one before it has; a Word file's lists are bullets or numbers by the format its numbering gives them (`w:numFmt`), not by being a list.
  - Both lists are only where a text is one of points — a record's description, a school's notes, the skills, a module of the user's own. The summary stays paragraphs and marks.
- **Why**: the shape is the same one D21 chose and the page already draws lists from; naming the kind keeps the invariant visible in the model rather than in a `false` and a `true` that could both stand. Counting in one function keeps the page, the exports and the field's document agreeing on a number that is not in the words.
- **Alternatives**: `ordered?: boolean` beside `bullet?: boolean` (set aside: two flags that can both be true describe no list, and every reader would have to know which wins). Keep the numbers in the block's words (set aside: an item moved, deleted or nested would carry a stale number, and a text's words would no longer be what the user wrote). Start a list at a number the user picks, and continue one across a paragraph (set aside: Markdown and the page number from 1 and read a list as ending where no item stands; a start field is a shape to add when a user asks for one).
- **Consequences**: a résumé saved with `bullet: true` reads back as a `bullet` list and is written that way; a backup written now and opened by an older build of the app shows a numbered item as a line of its own, as that build knew no list to put it in. The Markdown round trip keeps the kind and the depth, not the number a shorter list might have been written with. The Word reader now reads `word/numbering.xml` when a file carries it, so a numbered list imports as one instead of as a bullet. The landing's window carries its own copy of the model and the layout, and counts numbers in its own copy (D24); its feature list now says both lists. See [the rich text's tests](../src/domain/rich.test.ts), [the composition tests](../src/layout/compose.test.ts), [the Markdown round trip](../src/platform/markdown.test.ts), [the Word reader](../src/platform/office.test.ts) and [the app tests](../src/app.test.tsx).

### D37 · A run's size is the page's points, and a block's place is the user's where they say it

- **Status**: active.
- **When**: 2026-12-13, the user's answer to the two questions D36's work left open — the size "绝对的 pt", the place "对齐默认按照模版，用户可以手动切换".
- **Context**: the editor whose toolbar D36 answered also offers a run's size and a block's alignment. A size could be kept as a share of the résumé's body size, which would follow a change of style, or as the points the page prints. A place could be stored for every block, or only where the user asks for one; every template already places the summary (centered on some) and the rest at the start.
- **Decision**:
  - `RichRun.size` is a number of points, one of `richSizes` (8, 9, 10, 11, 12, 14, 16, 18, 20, 24). The set is closed: the field draws a class a size, and a paste or a file that brings another one is read as the size nearest to it, within half a point, or as no size. A run with no size is set in the size of the text it is in.
  - The document writes the size as `nsh/base`'s text style mark, `fontSize: "14pt"`. A page's `16px` reads as 12 points (four pixels to three points), so what an editor or a web page pastes keeps its size in the résumé's terms. The field draws the point as its pixel — the page at ninety-six to the inch — rather than as a share of its own smaller type, so a size is the size it will be printed in.
  - `RichBlock.align` is `"left" | "center" | "right" | "justify"`, written only where the user chose one. Where it is absent the template's own place stands: `look.centered` for the summary, the start of the column for every other block and for a list's items. A justified block gives every line but its last the whole column: its spaces first, and between its characters where it has none to give, as Chinese sets one. The field draws it where its host does — the desktop's text does, the web editor's lays its lines out itself and does not — while the page, the PNG and the PDF are the app's own and justify everywhere. A press on the alignment the selection already has takes the choice off again, so the template has its way back; the field shows no tool lit while the block's place is the template's, as it cannot know which template.
  - The page, the PNG, the PDF and a block's items read both; the Markdown keeps neither, as it has no size and no place of its own, and neither does the Word reader, which takes a file's content and not its type.
  - The toolbar names the size the selection would be printed in — the body's own where a run has none, which the field is given with the résumé's style — and offers a block's place in a menu of the template's own and the four. Clearing the formatting of a selection takes a size and a place off with the marks.
- **Why**: the résumé's page is the one thing its words are measured for, so a size written in points is the number the writer chose, and the size a style change leaves alone; a block's place is the user's only where they asked, which keeps every template's head and columns as they were. A closed set of sizes keeps the field's drawing, a file's reading and the page's measurement agreeing on the same numbers.
- **Alternatives**: a size as a share of the body's (`1.2`), following the style (set aside by the user: the points of the page are what is chosen). Any number of points (set aside: the field can draw only the classes it is given, and a file's odd size would be invisible in the field while on the page). Store the template's place in every block (set aside: a template change would then keep a place the user never chose, and a file's blocks would carry what a template decided).
- **Consequences**: a block's place and a run's size are part of a backup, the best the app keeps, and a résumé that used neither reads and writes exactly as before. A paste that brings a size now keeps it, which the summary's paste test says; a field's own type is smaller than the page's, so a size looks larger in the field than on the page, as a page seen at ninety-six to the inch would. The landing's window carries its own copy of the model and the layout (D24). See [the rich text's tests](../src/domain/rich.test.ts), [the composition tests](../src/layout/compose.test.ts), [the Markdown round trip](../src/platform/markdown.test.ts) and [the app tests](../src/app.test.tsx).
