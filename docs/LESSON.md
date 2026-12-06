# Lessons

Problems that cost real digging: the symptom as it looked, the cause, the fix. A lesson is a trap and how to recognize it. It is not a rule (those are in the modules' documents) and not a decision (those are in `DECISION.md`).

Search this file when something behaves strangely and the code looks right. Other documents point here as `L<n>`.

## Contents

- L1 · The preview never changed after an edit
- L2 · Text was measured before the app's font had loaded
- L3 · A line was too tall for large type
- L4 · A layout was right in the browser and stuck at one width on the Mac
- L5 · The ZIP the browser downloaded would not open
- L6 · A restored backup twinned a résumé
- L7 · The license file was a saved error page
- L8 · A skill that is itself a list lost all but its first word
- L9 · A real person was in the sample and the tests
- L10 · The toolbar stood over the paper
- L11 · A PDF could not be made where nothing draws off screen
- L12 · A change to `web/host.js` did nothing
- L13 · The second `nsh run` ended the first
- L14 · Nothing worked outside the sandbox once `capabilities` was declared
- L15 · `nsh test` with a directory failed with "no App.tsx"
- L16 · `nsh` was not found in a non-interactive shell
- L17 · An import test waits forever on a real host
- L18 · React habits in NSH
- L19 · The header's actions went off the window when many tabs were open
- L20 · A list cut at a page's edge went on lower down the next page, and then off it
- L21 · A press on the page threw "an effect keeps changing what it reads"
- L22 · The sample came back after the last résumé was deleted
- L23 · A dialog moved while it was being typed into
- L24 · A call into JS was interrupted after two seconds
- L25 · Text typed by a test went in at the start of a field on a real host
- L26 · On the macOS host in the background, a press on the header did nothing while a field had the focus
- L27 · A photo drawn on a canvas came out twice the size it was drawn at
- L28 · `硕士` matched alone and never with a `\b` after it
- L29 · Parts of one line of a PDF came back apart, or in the size of the run after them
- L30 · A page's reference was read as a number, and the page was not found
- L31 · A test looked for two words on a card that said them, and found nothing
- L32 · A drag ended as soon as the pointer moved
- L33 · The floating title was right once, and off by the last drag's travel ever after
- L34 · A drag in a headless test moved nothing
- L35 · A function called from a test file was not the app's
- L36 · A picture asked for during a drag was taken after it
- L37 · A drag in a test moved nothing, and the drag was right
- L38 · In the two-column template the name came after the sections
- L39 · On the Mac, text typed into the input kept the line height of its font
- L40 · On the Mac, the input's selection hid the words drawn over it
- L41 · A text inside a text took its weight and not its shadow, and the weight moved the words after it
- L42 · A test's keys made no selection in a browser, and its pointer dragged the selected words
- L43 · The selected words were counted where they were not
- L44 · An input method's composition was drawn where the caret had gone, not where it began
- L45 · A test told a headless run from a real host by a selection, and 0.8.1 made one
- L46 · A unit test on a real host could not load the app's one module
- L47 · The web runtime would not build: a target, and an archiver, were missing
- L48 · An editor with the focus took every key with a modifier, and the app's own did nothing
- L49 · A change was set back into the editor as it was made, and the caret moved
- L50 · A run of nothing but space was left out of the page
- L51 · A position in the editor's document was counted from where a node begins
- L52 · Escape took the selection with it, and a tool pressed after it met a caret
- L53 · On the macOS host, a drag ended at the start of a wrapped line selected a space more than the key set
- L54 · On the macOS host, a burst of typing with Return in it put a Return before the last characters of a line
- L55 · On the web host, a point a level deep stood where the first one did
- L56 · A mark's tool was unlit over a range bold in part, and took the bold off
- L57 · The bold was said to be wider than the word, and the selection was
- L58 · An empty paragraph above the selection moved it to the end of the text after an undo
- L59 · Two presses of a test were no double press on the web, and a real target refuses a touch and a held key

## When to add

- After a fix whose cause could not be seen from the symptom or from the code: a platform's behavior, an assumption everyone made, a file that was not what it looked like.
- At the time of the fix, while the symptom is fresh. An entry written later says where it was read from.

## When to update

- **The fix changes, or the trap leaves the code.** Say so in the entry, or remove the entry. A lesson about a trap that no longer exists misleads.
- **The same trap is met somewhere else.** Add the place to the entry. One trap, one entry.
- **A lesson turns out to hold everywhere.** Move the rule to the module's document and leave the story here.

## How to write an entry

`### L<n> · <the symptom in a line>`, then **Where**, **Symptom**, **Cause**, **Fix** and **Recognize it by**. A sentence or two each. Code by path and commit.

---

### L1 · The preview never changed after an edit

- **Where**: `src/layout/render.tsx` (fixed in 426325d).
- **Symptom**: a page on screen showed the résumé as it was when it opened. Edits in the form never reached it.
- **Cause**: the page read its items once, in the component's body. In NSH a component body runs once, and a value read there is a snapshot.
- **Fix**: every item is drawn from an accessor it follows (`item: () => TextItem`), read inside the JSX.
- **Recognize it by**: a screen that is right at first and then frozen. Look for a signal read in a component's body, or caught in a plain `const`.

### L2 · Text was measured before the app's font had loaded

- **Where**: `src/layout/measure.ts` (fixed in 535af3b).
- **Symptom**: pages were laid out at slightly wrong widths, in a browser, where the app's font loads a moment after the app starts.
- **Cause**: a canvas context that asked for a font before the font was registered keeps measuring in the font that stood in for it, however long one waits.
- **Fix**: `settleFonts()` waits until Inter measures as Inter (a probe of known text against a known width). Then the measurer starts over with a new context (`forget()`) and bumps `fontVersion`, and whatever was laid out is laid out again.
- **Recognize it by**: widths that are right in one run and wrong in another, depending on when the first measurement happened.

### L3 · A line was too tall for large type

- **Where**: `src/layout/flow.ts`, in `wrap` (fixed in 535af3b).
- **Symptom**: with large type, the name sat too far above the title.
- **Cause**: the line's height was scaled by the text's size twice, once by the column's default and once more by the paragraph's own.
- **Fix**: a line is as tall as its tallest text. The column's line height is scaled once.
- **Recognize it by**: spacing that grows faster than the type does.

### L4 · A layout was right in the browser and stuck at one width on the Mac

- **Where**: `src/ui/window.ts` (since 0d9731c).
- **Symptom**: on macOS, a layout meant to change with the window's width did not change. On the web it did.
- **Cause**: NSH 0.7.2's breakpoint classes (`md:`, `lg:`) follow the window on the web and do not on macOS.
- **Fix**: the layout reads the width itself, with `viewport()` and `responsive()` in `src/ui/window.ts` (over `windowSize()`).
- **Since 0.8.1** (2026-12-06, a probe on the macOS target: `md:flex-row` is a row at 1000 points wide and a column at 600), the classes follow the window on macOS too. The layout goes on reading the width itself: its breaks are its own, 1280 and 1024, and not Tailwind's.
- **Recognize it by**: an `md:` or `lg:` class in a screen. Until 0.8.1, it meant "on the web only".

### L5 · The ZIP the browser downloaded would not open

- **Where**: `src/platform/zip.ts` (fixed in 9a9ab28).
- **Symptom**: several pages exported as PNG from the browser came as one archive that no reader opened.
- **Cause**: the archive's fields were written big-endian. Every field of a ZIP is little-endian, whatever the machine writing it.
- **Fix**: every `DataView` write passes `true` for little-endian (`const little = true` at the top of the file says why).
- **Recognize it by**: a binary format written by hand. `DataView` writes big-endian by default. Look the byte order up in the format's specification, and open the file in something you did not write.

### L6 · A restored backup twinned a résumé

- **Where**: `src/platform/importer.tsx` (fixed in 9a9ab28).
- **Symptom**: importing a backup of a résumé already in the library did not make a second résumé. The copy carried the original's id, so the two were one.
- **Cause**: `parseBackup` returns the résumé as it was written, id and all, and the import added it as it came.
- **Fix**: an imported résumé takes a new id, its own times and a name nothing else has (`uniqueName`), as the requirements say a recovery does (D8).
- **Recognize it by**: anything that re-adds stored data without giving it a new identity.

### L7 · The license file was a saved error page

- **Where**: `assets/fonts/pdf/Tinos-OFL.txt` (fixed in cb86c86).
- **Symptom**: there was none. The file sat in `assets/` under the right name.
- **Cause**: the license text was fetched by hand from the font's repository, and what was saved was the repository's 404 page: 224 KB of markup and no license.
- **Fix**: the file now holds what the shipped font itself carries, its copyright line and the SIL Open Font License 1.1.
- **Recognize it by**: a file saved from the web under the name it was meant to have. Before shipping one, open it: its first lines and its size say whether it is what its name claims.

### L8 · A skill that is itself a list lost all but its first word

- **Where**: `src/platform/markdown.ts` (fixed in bbbb30c).
- **Symptom**: a Markdown résumé's "Git, CI/CD" came in as "Git".
- **Cause**: list items were cut at commas as well as at dashes, so a skill or a language that is itself a list kept only its first part.
- **Fix**: skills and languages are cut at the dash only.
- **Recognize it by**: a parser that splits on more than one separator. A separator inside an item is data.

### L9 · A real person was in the sample and the tests

- **Where**: `src/domain/sample.ts`, `src/domain/samplePortrait.ts` and the tests (fixed in bbbb30c and ca79cb8).
- **Symptom**: there was none. The sample résumé every new library starts with carried a real person's name, phone, email, GitHub address, city, employers and schools, and a stock photo of a third party.
- **Cause**: the sample was built from a real résumé. Replacing it took two passes: the second found two tests still using a one-word form of the old name, and a Chinese fixture made from how it sounds.
- **Fix**: everything is made up: `example.com`, a 555 number, a drawn portrait. It is a decision now (D9) and a rule in `docs/modules/resume.md`.
- **Recognize it by**: a fixture or a sample with a plausible name, a real domain or a real number. On 2026-12-06, git history was rewritten to purge `assets/portrait.jpg` across all commits and prune the empty follow-up commit (the sample's text fields in earlier commits had already been replaced).

### L10 · The toolbar stood over the paper

- **Where**: the editor's preview, as it was before the editor was built again (fixed in d5199a6; the editor was rebuilt in 79c5197).
- **Symptom**: in a narrow window, the floating toolbar covered the résumé's page.
- **Cause**: the toolbar stood at a fixed point of the preview, and a paper scaled down to fit the window reached under it.
- **Fix**: the toolbar stands in the preview's margin only while the paper leaves room on both sides (from 1440 points wide), and lies along the top otherwise. The tests cover the layout at the smallest window (1024 × 680) and at the default (1440 × 900).
- **Recognize it by**: an overlay positioned independently of content that scales. Look at the layout at both window sizes: `nsh test --target`, then the pictures in `.nsh/screenshots/`.

### L11 · A PDF could not be made where nothing draws off screen

- **Where**: `src/platform/pdf.ts` and `pdfFonts.ts` (recorded in `docs/implementation.md`).
- **Symptom**: exporting a PDF fails, with a message, where there is no `OffscreenCanvas`, as in some headless CI. macOS and the web were checked to work.
- **Cause**: a character no font of the app has is drawn as a picture of what the preview shows, on a canvas. Without a canvas there is no picture, and `exportPdf` rejects rather than write a page with a hole in it.
- **Fix**: none in the app. The failure says what it is.
- **Recognize it by**: an export that works on a desktop and fails in CI.

### L12 · A change to `web/host.js` did nothing

- **Where**: `web/host.js` (recorded in `docs/spike-verification.md`).
- **Symptom**: with `nsh run --target web` running, a change to the host module was not picked up, while changes to TSX were.
- **Cause**: the dev server takes a snapshot of `web/host.js` when it starts, and serves that to the page. Only the TSX is reloaded.
- **Fix**: restart the web dev server after editing it.
- **Recognize it by**: an edit under `web/` that seems to be ignored.

### L13 · The second `nsh run` ended the first

- **Where**: the `nsh` CLI (recorded in `docs/spike-verification.md`).
- **Symptom**: starting the web target while the macOS target was running ended the macOS session ("replacing the NSH development session"). On 2026-12-05 it ended the user's own running app: its changes not written were lost, and `storage.json` kept a write from four hours before.
- **Cause**: both default to the port the app had last, else the first free one from 8790, and a new session on a port replaces the one on it. The one replaced is ended, not asked to save.
- **Fix**: stop one before starting the other, or give the second its own `--port`. An agent that starts the app to look at it gives its own port every time (`nsh run --target web --port 8799`): the default port is where the user's session is. `nsh test` needs no care: it starts hosts and servers of its own.
- **Recognize it by**: a dev session that disappears when another starts.

### L14 · Nothing worked outside the sandbox once `capabilities` was declared

- **Where**: `nsh.json` (recorded in `docs/spike-verification.md`).
- **Symptom**: with a `capabilities` block in `nsh.json`, the desktop window and menu behaved as if limited.
- **Cause**: declaring `capabilities` turns "everything allowed" into "nothing allowed but what is listed". The window and the menu need `"application": true`.
- **Fix**: `nsh.json` lists what the app reaches: `application`, `fs` on `${dataDir}`, `picker`, `share`, `clipboard`, `openUrl` and `host`.
- **Recognize it by**: an API that works in another app and is refused in this one. Look at `capabilities` first.

### L15 · `nsh test` with a directory failed with "no App.tsx"

- **Where**: the `nsh` CLI, 0.7.2 (found 2026-11-28); the same in 0.8.1 (2026-12-06).
- **Symptom**: `nsh test src/i18n` stops with `error no App.tsx in …/src/i18n: add one, or pass the entry module`, although its help says a directory is accepted.
- **Cause**: the directory is taken as an app's directory, not as a folder of tests.
- **Fix**: none found. Give a test file (`nsh test src/i18n/index.test.ts`), or run from the root with `--filter` and words of the test's name.
- **Recognize it by**: that message.

### L16 · `nsh` was not found in a non-interactive shell

- **Where**: the machine (found 2026-11-28).
- **Symptom**: `nsh` runs in a terminal, and not from a script or an agent's shell.
- **Cause**: the installer puts it in `~/.local/bin`, as a link to `~/.nsh/bin/nsh`. The terminal's profile adds that to `PATH`, and a non-interactive shell does not load the profile.
- **Fix**: call `~/.local/bin/nsh`, or `export PATH="$HOME/.local/bin:$PATH"` first.
- **Recognize it by**: a command that works by hand and not from a tool.

### L17 · An import test waits forever on a real host

- **Where**: `src/app.test.tsx` (written into the test's own comment).
- **Symptom**: on `nsh test --target macos` or `--target web`, a test that presses the import button waits for a file that never comes.
- **Cause**: a real platform opens its own file picker, and no test can answer it. Only a headless run stands in for the picker (`app.onPick`).
- **Fix**: a test that needs the picker accepts either ending. It waits with a timeout, and returns when the editor did not open.
- **Recognize it by**: a test that is green headless and times out on a target. Pixels are the same: a headless run draws nothing, and `app.screenshot()` throws there.

### L18 · React habits in NSH

- **Where**: any TSX file (recorded in `docs/spike-verification.md`).
- **Symptom**: a runtime warning about an unsupported prop `key`; a `JSX` type the compiler cannot find.
- **Cause**: habits from React. A list is keyed on `Each` itself (`<Each of={items} key={(item) => item.id}>`), not on its children. Text goes inside `<Text>`. `JSX`, `Accessor`, `Signal` and `CanvasRenderingContext2D` are imported from `nsh`.
- **Fix**: the forms above.
- **Recognize it by**: a `key=` on a child of `Each`, bare text in a `View`, or a global `JSX.Element`.

### L19 · The header's actions went off the window when many tabs were open

- **Where**: `src/shell/AppHeader.tsx` (found and fixed 2026-11-28, in the change that opened the header up, D13).
- **Symptom**: with seven résumés open, the strip's tabs ran past the window's right edge and took the actions with them: no import, no export, no settings. With one or two tabs everything was in place.
- **Cause**: the list of tabs was sized to its content and gave up nothing. In NSH a flex item keeps its size unless its class says `shrink`: `min-w-0` alone does not make it give up anything, where a browser's items shrink by default. The container it replaced had `flex-1`, which shrinks. Measured headless: the same list was 1405 points wide with `min-w-0` alone and 1289 with `shrink`.
- **Fix**: the list is `min-w-0 shrink` with `overflow-hidden`, so it gives up its width to the actions and cuts only past its tabs' narrowest. A tab that can close is `shrink` too, with a floor of 96 points. `src/app.test.tsx` lays seven tabs out at both widths of the window.
- **Recognize it by**: a row whose content can outgrow the window. A container with neither `shrink` nor `flex-1` overflows beside its siblings, where the same classes in a browser would shrink. Open more of them than fit before calling a row done.

### L20 · A list cut at a page's edge went on lower down the next page, and then off it

- **Where**: `src/layout/paginate.ts` (fixed 2026-12-05).
- **Symptom**: a résumé with ninety skills had the second page's lines starting a third of the way down, and the third page's below the paper, where nothing shows them. A record that straddled a page break began the next page lower than the margin, by the height of what had stayed behind.
- **Cause**: `place(items, top, from)` took a `from` to measure the rest of a cut cluster from, and every call passed 0. The rest kept the coordinates of the whole cluster, and asked for the room of the lines left on the page before as well as its own.
- **Fix**: the rest is measured from its own first line: `from` is the top of the first row left, and each further cut starts from the next one.
- **Recognize it by**: a page after a cut that starts lower than its margin, or holds less than the page before it. A parameter that every caller fills with the same constant. The tests checked that nothing overlapped or overflowed; they now check where each page starts (`src/layout/compose.test.ts`).

### L21 · A press on the page threw "an effect keeps changing what it reads"

- **Where**: `src/editor/FieldsPanel.tsx` (fixed 2026-12-05).
- **Symptom**: pressing a record on the résumé page did not bring its fields into view. The press threw `Error: potential infinite loop: an effect keeps changing what it reads`.
- **Cause**: the effect that opens the record's section wrote `state.folded.set({ ...state.folded(), ... })`. It read the signal it wrote, so its own write ran it again, without end, until the runtime stopped it.
- **Fix**: the writes go through `foldSection`, which reads untracked (`untracked`), and the effect is told only by `state.toFields`.
- **Recognize it by**: an effect that spreads a signal into its own `set`. Nothing showed it for days, because no test pressed a block on the page; `src/app.test.tsx` does now.

### L22 · The sample came back after the last résumé was deleted

- **Where**: `src/store/library.ts` (fixed 2026-12-05).
- **Symptom**: a user who deleted every résumé, and was shown the empty library, found the sample in it again at the next start.
- **Cause**: the store could not tell a library that was empty from no library at all. Both came to "no résumé could be read", and that started the sample.
- **Fix**: the library is kept as the device has it when the stored value is a list, an empty one included. Only no value, or one in which nothing can be read, starts the sample.
- **Recognize it by**: a default applied to "nothing came back", where "the user made it empty" is a state of its own. A screen that draws an empty state (`library-empty`) is a state the store has to keep.

### L23 · A dialog moved while it was being typed into

- **Where**: the rename dialog in `src/library/Library.tsx` (fixed 2026-12-05).
- **Symptom**: in a headless test, `app.type` into the rename field typed one character, once the field's reason had been shown. Typed key by key with the keyboard, the field took every one.
- **Cause**: the reason's line came and went with the reason. The dialog's height changed with it and, centered as it is, everything in it moved under the pointer the moment the first character made the line go. The test types from where the field was.
- **Fix**: the line is always there (`rename-problem`), empty when there is nothing to say, and the dialog stays where it is.
- **Recognize it by**: a dialog that grows around its own validation. Keep the room a message takes, so that nothing moves when it comes or goes.

### L24 · A call into JS was interrupted after two seconds

- **Where**: the test runtime, found 2026-12-05 in `src/platform/office.test.ts`.
- **Symptom**: `error uncaught exception: the script was interrupted: a call into JS exceeded its budget of 2000 ms`, from a checksum over 34 MB.
- **Cause**: a synchronous loop was given megabytes to walk one bit at a time: eight steps a byte for the CRC-32.
- **Fix**: the checksum uses a table, one step a byte (`src/platform/zip.ts`); a test that needs a large file builds it without summing it. Whether the app's runtime has the same budget was not checked: a user is not kept waiting that long either way.
- **Recognize it by**: a loop over a file's bytes. A step per bit is a loop too many.

### L25 · Text typed by a test went in at the start of a field on a real host

- **Where**: the app's tests (`src/app.test.tsx`), found 2026-12-05 on `nsh test --target macos` and `--target web`; the same steps had passed headless.
- **Symptom**: headless, `app.type("id:input-basics-name", " II")` left `Sam Taylor II`. On a real host it left ` IISam Taylor`, and every test that waited for the appended text timed out.
- **Cause**: `type` is documented to type at the end of an input. The headless engine does. A real host focuses the field and types where the caret then is: the start of a field the test focused, as it is for a user who tabs into one. Into a field that already has the focus it does append.
- **Fix**: the tests write a field's whole value (`write` in `src/app.test.tsx`: `clear`, then `type`), and `type` alone fills only an empty field.
- **Recognize it by**: text in the wrong place, or a wait on text that never comes, on a real host and not headless. Nothing in a test may rest on where a caret is.

### L26 · On the macOS host in the background, a press on the header did nothing while a field had the focus

- **Where**: the app's tests on `nsh test --target macos`, found 2026-12-05: five of the twenty there failed, and had passed headless. The web host does not do it.
- **Symptom**: after `app.type` into a field, `app.press` on the library tab, the settings button or the zoom pill resolved and changed nothing. A marker in the storage showed the handler never ran. A press in the fields panel or the inspector still worked, and after Escape the header answered again. In the same state a dialog opened over the field (⌘,) took two Escapes to close: the field behind took the first.
- **Cause**: not the app. The host runs its windows in the background by default, and sends a test's input to a window that is not key; while one of its text fields has the focus, that window drops a press on the header. The same steps with `--foreground`, as a user has the app, work. Which views lose their presses, and why, was not found: a small app with the same header and one input took the press.
- **Fix**: the tests let the field go first (`leaveField` in `src/app.test.tsx`: Escape) before a press on the header, and close a dialog with as many Escapes as it takes (`escapeCloses`).
- **Recognize it by**: a press that resolves and changes nothing, on the macOS host only, and works once Escape was pressed. Run the test with `--foreground` before looking for the cause in the app.

### L27 · A photo drawn on a canvas came out twice the size it was drawn at

- **Where**: `redrawn` in `src/platform/portrait.ts`, found 2026-12-05 by a probe on the macOS host; the headless suite had passed.
- **Symptom**: a picture drawn small onto an `OffscreenCanvas` came back from `convertToBlob` with twice the width and the height it was drawn at. Nothing failed, and no test said so: the size was seen only when the image came back from a real host.
- **Cause**: `convertToBlob` draws at the screen's pixels per point unless `scale` says otherwise, and a Retina display has two. `pdf.ts` passes a `scale` of its own and never met it. A headless test run draws no canvas (L11), so a test cannot see what a host makes of one.
- **Fix**: `scale: 1`, with a comment saying why. What a host does with it was checked by a probe, since no test could: the app, running under `nsh test --target macos`, drew the picture and put the result in the test's `Storage`, which the test read. The probe was removed afterwards.
- **Recognize it by**: an image exactly twice the size it was drawn at, on a Retina display only, and a size no test asserts.

### L28 · `硕士` matched alone and never with a `\b` after it

- **Where**: `DEGREE` in `src/platform/markdown.ts`, found 2026-12-05: a Chinese line that named a degree was not read as one, and "江北大学, 硕士, 软件工程" came back with no degree.
- **Symptom**: `/硕士\b/` matched nothing in "计算机科学与技术硕士"; `/硕士/` matched. The Latin alternatives of the same expression, `master\b`, worked.
- **Cause**: `\b` stands between a `\w` character and one that is not, and in JavaScript `\w` is `[A-Za-z0-9_]`. A Chinese character is not a word character, so after `硕士` there is no boundary to find.
- **Fix**: `\b` stays on the Latin alternatives, in a group of their own; the Chinese terms follow without it (`src/platform/markdown.ts`).
- **Recognize it by**: an expression that alternates Latin abbreviations and Chinese words, with one `\b` outside the group.

### L29 · Parts of one line of a PDF came back apart, or in the size of the run after them

- **Where**: `contentLines` in `src/platform/office.ts`, found 2026-12-05 with a PDF the app itself had exported: "Fabrikam Labs, Frontend Engineer" came back as "Fabrikam Labs · , Frontend Engineer", and a line in regular type as a heading.
- **Symptom**: a separator before a comma; a company's name and its role in different sizes; a point read as a heading. Only in PDFs that kern (a `TJ` array with numbers between the runs) or set one line in several runs.
- **Cause**: the gap before a run was judged from where the last run was thought to end, at `0.8 × size` for the run's length whatever its glyphs, and the kerning numbers in a `TJ` array were taken for points where they are thousandths of an em. And a line was written out at the next `Tf`, so it took the size and weight of the run that followed it.
- **Fix**: a `Font` says how far its glyphs advance (`/W`, `/Widths`, else an estimate by kind of character), the pen follows them, and the `TJ` numbers are divided by a thousand. A line keeps the size and weight of its first run. The room left before the next run is measured in ems of that size: more than one is ` · `, more than a fifth a space, less nothing.
- **Recognize it by**: a ` · ` or a space right before a comma, and only in a PDF with kerning or with several fonts on one line.

### L30 · A page's reference was read as a number, and the page was not found

- **Where**: `firstPage` and `contentOf` in `src/platform/office.ts`, found 2026-12-05 while the portrait reader was written; they were new, and the text reader had always gone through `reference`.
- **Symptom**: with a page tree whose kids are a list, no first page was found and a PDF's portrait was not read; a file with one page and one content stream was right.
- **Cause**: `Number("3 0 R")` is `NaN`. An indirect reference is two numbers and an `R`, not a number.
- **Fix**: `firstNumber` takes the digits before the space (`src/platform/office.ts`), as `reference` does for a dictionary's value.
- **Recognize it by**: right on the smallest file and wrong where a list holds the references.

### L31 · A test looked for two words on a card that said them, and found nothing

- **Where**: `app.texts()` in a probe for `src/app.test.tsx`, found 2026-12-05: `app.texts().includes("刚刚")` was false on a library whose card said "编辑于 刚刚".
- **Symptom**: a text that was plainly on screen was not found, and a `not.toContain` of it passed for no reason.
- **Cause**: `app.texts()` holds each `Text` node whole, and `includes` compares a node with the string. A part of a longer line never matches.
- **Fix**: a part of a line is found with `some((text) => text.includes(part))`, a whole node with `includes`. Where a test must find one word on its own, the word has a node of its own, as the library's 未保存 has (`src/library/Library.tsx`).
- **Recognize it by**: an `includes` of words that sit inside a sentence, and a screen dump that shows the sentence.

### L32 · A drag ended as soon as the pointer moved

- **Where**: the section drag, `src/editor/reorder.ts`, found 2026-12-05 with a probe of the press, the pan and the mouse events on the headless engine and the macOS target.
- **Symptom**: a drag that began on a press was over by its first move.
- **Cause**: when a pan begins, the press under it is cancelled, and a button's `onPressUp` reports that: "released, moved away or cancelled". It fires at the start of the drag, not at its end. A `Button` of `nsh/base` takes no `pan` of its own either.
- **Fix**: the drag is the pan of a view around the grip (`onPanStart`, `onPanEnd`), which fires with the button inside it. Where the pointer let go is the pan's `origin` and `translation`; the pointer on the way is the mouse (`onMouseMove` on the panel around it).
- **Recognize it by**: a `dragAndHold` in a headless test that reaches `onPressUp` before `onPanEnd`, and a drop that runs at the first move.

### L33 · The floating title was right once, and off by the last drag's travel ever after

- **Where**: `src/editor/reorder.ts`, found 2026-12-05 in a browser on the web target, on the second drag.
- **Symptom**: the first drag's floating title followed the pointer. On the second it drew 212 points below it: the first drag's travel.
- **Cause**: the pan drives an animated value that carries on from where it let go. The next drag starts the value where the last ended, and a `set(0)` as the drag begins is overwritten by the pan's next frame.
- **Fix**: the floating title is not bound to the pan's value. It is placed by the pointer's own moves, as the line that marks the place is (`travel`, a signal, in `src/editor/reorder.ts`), so each drag starts at nothing by construction.
- **Recognize it by**: a preview bound to `pan` that is right in the first drag of a session, and a reset of an animated value that does nothing while a drag is on.

### L34 · A drag in a headless test moved nothing

- **Where**: `src/app.test.tsx`, 2026-12-05, the test that drags a section's title.
- **Symptom**: the drag reordered on a target, and headless it put the section back before the one it was dragged away from.
- **Cause**: headless, the panel's `onMouseMove` fires once, where the drag began, and never as it moves. The drop took that last mouse event for where the pointer let go.
- **Fix**: the place is taken from where the pan let go (`origin` and `translation`), which every target reports; the mouse follows the pointer on the way only. So what a drag marks on the way is not to be seen in a headless run either: `src/editor/reorder.test.ts` drives the drag from places measured for it.
- **Recognize it by**: a drag that works on a target and not headless, and a drop position equal to the grip's; a mark of a drag's way that a held headless drag never shows, though the target does.

### L35 · A function called from a test file was not the app's

- **Where**: `src/app.test.tsx`, 2026-12-05: `toMarkdown(resume)` called in a test of the app wrote `## en.module.summary`.
- **Symptom**: called from a test of the app, a function of the app answered with its message keys, while the app on screen said the words.
- **Cause**: the test and the app are bundled as two instances of a module. `installTranslations()`, run by the app's, installs into the app's `nsh/i18n`; the test's has none. The same holds for anything a module keeps: a signal read in the test is not the one the app set.
- **Fix**: a test of the app asks the screen (`app.texts()`, `app.accessibility()`, `app.layout()`). What a function makes of its own is tested in its own file, which installs the translations, as `src/platform/markdown.test.ts` does.
- **Again**, 2026-12-06: `platform.os`, read in a test file to tell the web target from the macOS one, said `"ios"` on both, with the app opened as `"macos"` — the runner's own, not the app's. A test tells one host from another by what the harness answers (`app.window("main").state()` throws on the web; `app.screenshot()` headless).
- **Recognize it by**: a message key where a word was expected, in a test file that imports from `src/`.

### L36 · A picture asked for during a drag was taken after it

- **Where**: `src/dev/tour.test.tsx`, found 2026-12-05 on the macOS and the web targets.
- **Symptom**: a `screenshot` sent while `app.drag` was still moving showed the list as it was after the drop.
- **Cause**: a target runs a test's steps one after another, and `drag` returns once the pointer has lifted. `dragAndHold` is refused by every native agent but Linux's and iOS's, and `drag` takes no `hold` on macOS. A drag that is not waited for is awaited all the same.
- **Fix**: the tour keeps what a drag leads to. What it looks like on the way is looked at once by hand, with the drag's own signals set (`module`, `mark`, `travel` in `src/editor/reorder.ts`) by a timer in a throwaway copy of the file, and what it marks on the way is tested in `src/editor/reorder.test.ts`.
- **Recognize it by**: a step left unawaited so that another can catch it half-way, and two pictures of one moment that are the same size.

### L37 · A drag in a test moved nothing, and the drag was right

- **Where**: `src/dev/tour.test.tsx`, 2026-12-05, a drag of 116 points down a section's grip.
- **Symptom**: on a target, a drag of the work's title moved nothing, in every flow it was tried in, while the same drag by hand moved the section.
- **Cause**: the distance was typed. With the sections open, the next title is not a row below: it is under the section's own records and its way to add one, 212 points down. At 116 the pointer let go over the work's own block, where nothing moves. A trace of the drag, written on screen by a throwaway copy of `reorder.ts`, showed every step right.
- **Fix**: the distance comes from `app.layout`, from the grip's middle to past the middle of the title to be crossed (`id:section-<module>` is that title's row).
- **Recognize it by**: a `drag` with a number typed for `y`, and an order the same before and after in every variant of a flow.

### L38 · In the two-column template the name came after the sections

- **Where**: `twoColumns` in `src/layout/compose.ts`, reported by the user 2026-12-05, after the sections were made reorderable.
- **Symptom**: in 双栏现代 the name and the title stood under 个人简介 and 工作经历, and sank further as more was added to them. The other five templates were right.
- **Cause**: the rewrite that draws the sections in the résumé's order put its loop above the two lines that write the name and the title into the main column. The test of the order met it and passed: its helper leaves out everything of `basics` (`sectionNames` in `src/layout/compose.test.ts`), so it compared the sections with each other and never with the head.
- **Fix**: the name and the title are written before the loop. Each template has a test that nothing of a section is above the name, on a resume longer than a page (the name is at the top of the page).
- **Recognize it by**: a rewrite that moves a loop and leaves what stood before it after it; a test helper that filters out the one part whose place was not to change.

### L39 · On the Mac, text typed into the input kept the line height of its font

- **Where**: the summary's field, `src/editor/rich.tsx`, found 2026-12-06 on the macOS target, lining a text drawn over an input up with the input's own.
- **Symptom**: with a preset value the two lay line for line. As soon as a letter was typed the input's lines fell out of step with the drawn ones, a little more with every line.
- **Cause**: the macOS input lays what the user types at the font's own line height (15 points for 12-point Inter) and applies `leading-*` only to a `value` the app set. Of `leading-5`, `leading-4`, `leading-[18px]` and `leading-[15px]` on both, the last is the only one where the typed, the preset and the drawn text all coincide, on macOS and on the web.
- **Fix**: both layers are set to `leading-[15px]` (`LINE`), written out as a class since a value in a template string is no class, with the same room around them.
- **Recognize it by**: an input and a text over it that agree until something is typed in it, and then drift line by line.

### L40 · On the Mac, the input's selection hid the words drawn over it

- **Where**: `src/editor/rich.tsx`, 2026-12-06, the macOS target.
- **Symptom**: with the summary selected, the field showed a solid block where the selected words were; the page showed the bold rightly, and the web showed the words in a blue selection.
- **Cause**: macOS draws an input's selection over everything under the input, the text drawn over the input included: neither the order of the two nor `zIndex` on either changes it. The platform's own selection colour is opaque in a window that is in front; a colour the app gives is drawn see-through. In a window that is not in front, which is what a test target runs in by default, the selection is the platform's gray and opaque whatever colour is set.
- **Fix**: the input's selection is `selection:bg-info`. It is looked at on the macOS target with `--foreground`, and the picture is measured outside the run: a screenshot of the window is too large to decode within a call's budget (L24), and `app.count` does not see a text nested in a text.
- **Recognize it by**: a block with no words in it where a selection should be; a picture taken on a target that shows it while the app by hand does not.

### L41 · A text inside a text took its weight and not its shadow, and the weight moved the words after it

- **Where**: `src/editor/rich.tsx`, 2026-12-06, the macOS and the web targets.
- **Symptom**: bold runs in the field were drawn no bolder with a `textShadow` on the nested text, in either look; drawn `font-bold`, they moved every word after them (9 pixels in a line of twenty bold characters), and the caret with them.
- **Cause**: a `<Text>` inside a `<Text>` honours `fontWeight` and a class of `font-bold`, and ignores `textShadow`; only the outer text draws a shadow. And the bold face is wider than the body's, by about two per cent with the app's font.
- **Fix**: a run is drawn `font-bold` and tracked back by what the measurer says it gained, a character at a time (`trackingOf`): the line is then as wide as the plain one to the pixel, on both targets. The tracking is taken after the fonts are there (L2), so it reads `fontVersion()`.
- **Recognize it by**: a style that works on a text of its own and does nothing on one inside another; a bold run after which the caret no longer stands where the input's text ends.

### L42 · A test's keys made no selection in a browser, and its pointer dragged the selected words

- **Where**: `src/app.test.tsx`, 2026-12-06, the web target; the same steps passed on macOS.
- **Symptom**: after `mod+a`, or `mod+left` and `shift+right`, the bold button stayed disabled on the web. A drag over words that were already selected left nothing selected.
- **Cause**: the keys a test sends are events a browser does not act on: a `textarea` selects nothing for them. A pointer pressed on selected text drags that text, as it does for a user, and begins no new selection. `compose` runs headless and on macOS only.
- **Fix**: what needs a selection is asked with a drag of the pointer, which every target makes; a selection made by keys is gone on with only where `mod+a` made one; a composition is asked only where `compose` answers; and the same words are not dragged over a second time.
- **Again, on the macOS target** (2026-12-06, `nsh/base`'s `RichEditor`, the summary's field): after a triple press had the paragraph selected, a drag starting inside it began no selection — the paragraph stayed. Two presses one after the other at one point are a double press there, and three a triple. A test rests the pointer between its steps, and comes to a double press last.
- **Recognize it by**: a test that passes on macOS and fails on the web at its first step that needs a selection; a second drag that starts where the first ended.

### L43 · The selected words were counted where they were not

- **Where**: the measure of a selection's picture, 2026-12-06, the macOS target.
- **Symptom**: the same field was judged to show its selected words over one background and not over another. Neither was true: the words were hidden in both.
- **Cause**: the selection's box was taken as the extent of every pixel of its gray in a region, and other parts of the screen had that gray; the words counted stood on the lines beside the selection. A rule was built on it, that a background decides which of two layers is on top, and was undone only by the picture itself.
- **Fix**: the box is the one band of that colour on the text's own line, and a picture is looked at as well as measured before anything is concluded from it.
- **Recognize it by**: a measurement that changes with what stands around what it measures, and a cause that was never changed on its own.

### L44 · An input method's composition was drawn where the caret had gone, not where it began

- **Where**: the summary's field (`src/editor/rich.tsx`), 2026-12-06, the macOS target; the web target, whose harness composes nothing, by reading its runtime and then by dispatching in a browser the events a composition fires, in Chrome's order and in Safari's.
- **Symptom**: a composition begun after "one " was drawn nine characters in (`one two tzhonghree`) while the input showed `one zhongtwo three`. A test that composed at the end of the text could not see it: the end is the end, wherever the caret is told to be.
- **Cause**: macOS sets what is being composed as marked text and moves the caret on to its end, and tells of that selection (`onSelectionChange` 9, 9) before it tells of the composition (`onCompositionChange`); the mark was placed at the selection as it stood when the composition was told of. A browser does the opposite: it tells of the composition first, with nothing in it, and then reports each step of it as typed text, in `onChange`, as it does for every input. So the mark was lost there on every `onChange`; and where a browser's `input` comes before its `compositionupdate` (Safari's order), the same step was drawn twice.
- **Fix**: the last two selections the input told of are kept, with when. A caret told together with the composition (a fifth of a millisecond after it moved, against tens at the least for what a user did), which has just moved on from where the selection before it stood by as many characters as are being composed, was moved by the composition: it stands where that selection was, in place of what was selected (`whereCompositionStands`, `src/domain/bold.ts`). The time is what makes it sure: by the distance alone the headless engine, which tells of the composition long after the typing moved the caret on by one character, took the typing's caret for the composition's. A timer set when the selection is told fires before the composition is told, even on macOS where the two are a fifth of a millisecond apart, so a turn of the event loop cannot tell them apart. The mark stays while the text holds it where it stands (`holdsMark`), and goes with the composition's end. The orders of macOS, of the headless engine and of a browser are unit tests of the domain's functions; `src/app.test.tsx` composes after "one ", over a selection and at the start on macOS and headless, and on macOS commits over a selection with a key and undoes it (the headless engine ends a composition with nothing committed when a key is pressed in it). In a browser the composition is shown marked where it stands in both orders, the bold of a selection it replaces follows it, and ⌘Z takes the composition back as one step; there the runtime gives the app no key while a composition goes on, and the page shows the text of the composition in progress, where on macOS it waits for the commit.
- **Recognize it by**: anything placed "at the caret" on an event the platform sends after it has moved the caret already, and a test that passes at the end of a text. The events are logged in the order they come before either is trusted.

### L45 · A test told a headless run from a real host by a selection, and 0.8.1 made one

- **Where**: `src/app.test.tsx`, 2026-12-06, the headless engine of NSH 0.8.1 (D22).
- **Symptom**: a test that a headless run skipped on 0.7.2 went on there on 0.8.1, and stopped at its first picture ("a screenshot needs a real platform"), then at a part of the text to be selected with the arrow keys.
- **Cause**: the test asked whether `mod+a` had made a selection, and took the answer for a real host's. 0.7.2's headless engine made none; 0.8.1's makes one, and moves no caret still, so all of the text stayed selected.
- **Fix**: what a run draws is asked with `draws` (its `screenshot`), and what its keys do is asked by doing: the part that needs a caret that moves goes on only where the bold came out as it would with one.
- **Recognize it by**: a capability read as a proxy for another. A headless engine gains a key between two versions of `nsh`: a test asks the run for what its next step needs, not for something that used to go with it.

### L46 · A unit test on a real host could not load the app's one module

- **Where**: `src/platform/share.ts`, 2026-12-06, `nsh test --target macos` with `nsh-extra` (D22).
- **Symptom**: three unit test files that import `files.ts` stopped on the macOS target before their first test: "could not load module 'nsh-extra' (only registered native modules and bundle chunks can be imported at run time)". The headless run passed, and so did the app's own tests.
- **Cause**: `Share` was imported at the top of `files.ts` for one function at its end, and everything the unit tests wanted of the file was plain functions above it. The host that runs a real target's unit tests does not have the module; the host built for the app does.
- **Fix**: what needs the module is a module of its own (`share.ts`), imported by the exporter alone.
- **Recognize it by**: a unit test that fails at the bundle on a real target and passes headless, with the name of an NSH module in the error.

### L47 · The web runtime would not build: a target, and an archiver, were missing

- **Where**: the machine's Rust toolchain, 2026-12-06, the first `nsh test --target web` with `nsh-extra` (D22).
- **Symptom**: "can't find crate for `core`… the `wasm32-unknown-unknown` target may not be installed", then, with it installed, "failed to find tool `llvm-ar`" in the build script of `zstd-sys`, and then, with that found, "the app's web runtime calls JS through wasm-bindgen 0.2.129… which needs the wasm-bindgen CLI of that version".
- **Cause**: an app with a Rust nshm builds its web runtime from source, where the stock runtime was only downloaded before. The build sets `AR_wasm32_unknown_unknown=llvm-ar` for it and looks for the archiver nowhere else, and the module's JS glue is cut by a tool the toolchain does not bring.
- **Fix**: `rustup target add wasm32-unknown-unknown`; the `llvm-tools` component's `bin` on `PATH` (`$(rustc --print sysroot)/lib/rustlib/aarch64-apple-darwin/bin`), which holds `llvm-ar`; and `cargo install wasm-bindgen-cli --version 0.2.129 --locked`. The installation page names the target and neither of the other two.
- **Recognize it by**: a web build that compiles crates where it used to download a runtime, and a `cc-rs` error about a tool.

### L48 · An editor with the focus took every key with a modifier, and the app's own did nothing

- **Where**: `src/shell/Shell.tsx`, `src/editor/Editor.tsx`, `src/editor/RichTextField.tsx`, 2026-12-06, the rich field (D21).
- **Symptom**: with the summary's field focused, ⌘S did not save, ⌘N opened nothing and ⌘, no settings; each worked with the focus anywhere else.
- **Cause**: a `RichEditor` that has the focus binds the keys of its commands and takes every key that has a modifier, known to it or not. The app's bindings were made for when nothing is being typed (`when: "notEditing"`), and save alone was bound for everywhere.
- **Fix**: the keys that work over a field are bound `{ when: "always", overFocused: true }`: they come before the bindings of the views and take the key first. ⌘I is left to the field, where it is italic.
- **Recognize it by**: a key that works on every screen but in one field, and a field that handles keys itself.

### L49 · A change was set back into the editor as it was made, and the caret moved

- **Where**: `src/editor/RichTextField.tsx`, 2026-12-06.
- **Symptom**: every keystroke was followed by the document's being set again and the selection's being placed, so that a caret moved by the arrow keys jumped; after a selection of all the text, ⌘I made nothing italic.
- **Cause**: the store's effects run at once, inside the signal's set. `onChange` told the résumé of the editor's text before it had said what the editor held, and the effect that follows the résumé read the old value, found it different, and wrote the text back into the editor. A selection of all the text has no anchor and no head, and was placed at the document's start, a caret.
- **Fix**: what the editor holds is said before the résumé is told. A selection that is not of text stands over the whole of the text, from its first word to its last.
- **Recognize it by**: a value compared in an effect that a call earlier in the same function is about to change; a selection read as `{ type: "all" }`.

### L50 · A run of nothing but space was left out of the page

- **Where**: `src/layout/compose.ts`, 2026-12-06, `richRuns`.
- **Symptom**: on the page and in the PDF two words stood together where a space belonged ("rebuilt支付平台"), while the field showed the space.
- **Cause**: a run whose text is only space was taken for a run with nothing in it and left out. A rich text keeps the room between two words in a run of its own where the word after it is made differently from the word before.
- **Fix**: a run is kept whatever it holds; a block is left out only where no run of it has a word in it.
- **Recognize it by**: a filter on `trim()` applied to a run where a block was meant.

### L51 · A position in the editor's document was counted from where a node begins

- **Where**: `src/domain/rich.ts`, 2026-12-06, `paragraphsOf`.
- **Symptom**: a selection placed after an undo stood a character off, more in a second paragraph and more again in a list.
- **Cause**: the document was walked as though a node's content began where the node begins. As ProseMirror counts, a node takes one position to open and one to close: the document's content begins at 0, and a paragraph's one past where the paragraph begins.
- **Fix**: the walk is told where each node's content begins, and a container's content begins one past where the container begins.
- **Recognize it by**: positions that agree in the first paragraph and drift after it; a count by hand that forgets the two positions of a node.

### L52 · Escape took the selection with it, and a tool pressed after it met a caret

- **Where**: `src/app.test.tsx`, 2026-12-06, the tests of the rich field's tools (D21).
- **Symptom**: a tool pressed after `leaveField` changed nothing: the bold tool was not lit, and the link's dialog offered no way to take the link off.
- **Cause**: Escape is the field's way out, and the editor lets the selection go with the focus it had: what is left is a caret at the end. A tool acts on what the field kept, and a caret has no words.
- **Fix**: a tool's press is itself what takes the focus off the field: the tests press the tool with the field focused, and say of the selection it kept.
- **Recognize it by**: a test that leaves a field before pressing a tool of that same field, to have the focus "elsewhere".

### L53 · On the macOS host, a drag ended at the start of a wrapped line selected a space more than the key set

- **Where**: `src/app.test.tsx`, 2026-12-06, `nsh test --target macos` (D22).
- **Symptom**: text dragged over from the middle of the field to its left edge, then ⌘B: the device held the words in bold, and the tool said the selection was not bold. The selection the session reported began one position before the bold run.
- **Cause**: where a line of the field wraps, a drag that ends at the left of the wrapped line reports the selection from the wrap's own space, while the key sets the mark from the line's first character. A page with a `RichEditor` and nothing else shows the same: it is the host's.
- **Fix**: the test drags eighty points from the middle, to a place inside a line.
- **Recognize it by**: a selection's reported end at a line's start, and a mark that covers one character less.

### L54 · On the macOS host, a burst of typing with Return in it put a Return before the last characters of a line

- **Where**: `src/app.test.tsx`, 2026-12-06, the test of the field that grows (D21); seen as well in a page with a `RichEditor` and nothing else.
- **Symptom**: twenty-one paragraphs typed in one step came out with a word at the start of the wrong line ("…Line 17 of the summary.Line 18…"), from about the thirteenth on, each time the last few characters before a Return.
- **Cause**: the host types as fast as it can, and after some three hundred characters the editor's typing is behind the keys: a Return is applied while the characters before it are still on their way, and they land after it. A line typed in a step of its own, then Return, is never out of order; nor is the headless engine.
- **Fix**: the test types a line at a time. A person types slower than the editor falls behind; that it cannot happen to one was not tried.
- **Recognize it by**: text out of order only on a real target, only with Return in it, and only after a few hundred characters of one step.

### L55 · On the web host, a point a level deep stood where the first one did

- **Where**: `src/editor/RichTextField.tsx`, 2026-12-06, the field of points (D21), `nsh test --target web`.
- **Symptom**: on macOS a deeper point stood in from the side, under a hollow mark; on the web it stood at the first point's place, and only its mark was another. The page, the PDF and the Markdown had it right.
- **Cause**: the web host gives a list no indent of its own, where the desktop's editor sets a list in a list in by itself. A node's classes are given by type name, so a list's left padding moves every level alike, the first too; and a class written as a selector (`[&_ul]:ml-4`) took the marks away and indented nothing.
- **Fix**: on the web alone (`platform.os`) a list in a field of points is given twelve points of room on the left: the first level stands a step in from the field's edge, and each one under it a step in from the one before.
- **Recognize it by**: a list indented on one target and not on another; a node class that works for every node of the type or for none.

### L56 · A mark's tool was unlit over a range bold in part, and took the bold off

- **Where**: `src/editor/RichTextField.tsx`, 2026-12-06, `activeOf` (D21); headless, the macOS target and the web target.
- **Symptom**: with "Led **the** *team*" all selected, the tools for bold and for italic were unlit, and a press on the unlit bold tool took the bold off "the". The hint of each tool says what it does — set the mark, or take it off all where any was — so the light alone was wrong.
- **Cause**: the light was read from `session.isActive`, which says a mark is active where *all* of the selection is in it; the key and the tool toggle by ProseMirror-commands' rule, which takes the mark off where *any* of the selection is in it and sets it on all where none is. It was taken for two rules at first, the toolbar's and the keys': they are one, and a probe on the target showed it.
- **Fix**: over a range of text the light follows the rule of the press. It is lit where any of the range is in the mark (`runsBetween`, `src/domain/rich.ts`); with a caret it is as the editor reports it.
- **Recognize it by**: a toggle whose state is read by one rule and switched by another. Ask of a toolbar lit or unlit what a press does to a selection that is half in the state.

### L57 · The bold was said to be wider than the word, and the selection was

- **Where**: a report with a picture, 2026-12-06: on the page “个project里的” was bold where `project` was meant (D21). Nothing was changed in the code; tests say what is true.
- **Symptom**: on the page a bold run wider than the English word, its Chinese neighbours in it.
- **Cause**: none was found in the app or in the engine. On the macOS target and the web target the pointer's hit is exact to the half of a character (a Chinese one is twelve points wide, and the English word there thirty-eight); the field's blue selection is what the key and the tools act on; the page draws the run as the résumé keeps it. A drag over a word that narrow takes a neighbour with it easily on a trackpad, and the page has no selection to compare with: the picture was the page's, and nothing in it said what had been selected. A second press over a selection that is bold in part takes the bold off all of it (L56).
- **Fix**: `src/app.test.tsx` selects with the pointer in Chinese and English text — the character before the word, the word alone by a double press, from it to the line's two ends — and reads the range from the résumé; `src/layout/compose.test.ts` sets a word in bold between Chinese words on the page, for each template.
- **Recognize it by**: marks said to "spread", with a picture of the page. The selection in the field is looked at first, before the key is pressed, and the characters are counted from what the résumé holds, never by eye: positions counted by hand in the probes gave four "off by one" findings, and each was the count.

### L58 · An empty paragraph above the selection moved it to the end of the text after an undo

- **Where**: `src/domain/rich.ts`, 2026-12-06, `offsetOfPos` and `selectionAfter` (D21); found by reading while L56 was fixed, and shown by a unit test run on the committed file.
- **Symptom**: a Return at the start of the summary, a word selected and set in bold, ⌘Z: the selection stood at the end of the text, and what was typed next went there.
- **Cause**: the place in the words was counted over the rich text, which keeps no empty paragraph, with the place's paragraph counted among all the document's: one line more for each empty paragraph above it. One document was walked twice, and the two walks disagreed about what a block is.
- **Fix**: one walk, `placedOfDoc`, gives every textblock of a document its runs and the place its content begins, an empty paragraph too; the rich text, the places and `runsBetween` are read from it. An empty paragraph at either end of the document is no line, as a rich text keeps none; one in the middle is.
- **Recognize it by**: two walks of one document that count the same thing; a place right in the first paragraph and wrong after a paragraph with nothing in it.

### L59 · Two presses of a test were no double press on the web, and a real target refuses a touch and a held key

- **Where**: `src/app.test.tsx`, 2026-12-06, the rich field's tests with the pointer (D21), `nsh test --target macos` and `--target web`.
- **Symptom**: two drags at one point, one right after the other, selected the word between two Chinese characters on macOS and left a caret on the web: the tool pressed after them changed nothing. `app.touch` and `keyboard.down` are refused on a real target ("headless only for now"), and a probe of many steps ended at the test's thirty seconds.
- **Cause**: the macOS agent counts the presses of one point as a double press; the web harness sends each as one press. Those steps run headless, on Linux and on Windows for now. `test(name, body)` has thirty seconds unless a third argument says more.
- **Fix**: the double press is tried on every host that draws, and where it leaves a caret the test says so — and fails there unless the agent reads no window's state, as the web's does not. The pointer tests give their own time.
- **Recognize it by**: a step that changes nothing on the web and works on macOS; an error naming a step as unsupported on a target; a host read from `platform` in a test file, which is `"ios"` on every target (L35).
