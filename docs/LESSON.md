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
- **Recognize it by**: an `md:` or `lg:` class in a screen. Until NSH changes, it means "on the web only".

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

- **Where**: the `nsh` CLI, 0.7.2 (found 2026-11-28).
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
