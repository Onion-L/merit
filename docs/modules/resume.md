# resume

The résumé itself and the state the app keeps: what the user writes, what is made of its words, and how it looks, the file it is kept in, the sample a new device starts with, the library of résumés with its saving and undo, the open tabs, and the settings. Starts at `src/domain/resume.ts`; the state is under `src/store/`.

## Rules of the module

- **`domain` knows nothing about screens or storage.** It imports from no other folder under `src/`. One shape is what the layout, the exports and the imports share.
- **The sample is fictional and stays so** (D9): a person who is nobody in particular, `example.com`, 555 numbers, a drawn portrait.
- **Signals are private; getter functions are exported** (`export const library = () => resumes();`), each noted "(tracked where it is read)". A reader tracks the value without being able to set it.
- **Each store module owns its storage key** (`merit.library.v1`, `merit.session.v1`, `merit.settings.v1`) and reads it as if it were older or damaged. The version is in the key, so an old shape is left where a new reader can find it.
- **`src/store/index.ts` is the only start-up.** It installs the translations, reads the settings, reads the library and the session together, restores the tabs, then lets the fonts settle. All of it is read from the device once, before the first screen shows. A new stored thing is read here, in this order.

## The model (`src/domain/resume.ts`)

The types, the constants derived from them, and the pure functions that check or format a value.

- **Eight fixed modules; the résumé says in what order they come.** `modules` lists them and `listModules` the six that hold records. The head (`basics`) is always first. The other seven (`orderedModules`) come in the résumé's `sectionOrder`, which a résumé starts with as `modules` has them; `sectionOrderOf` gives that order whole, a section it leaves out following where a résumé starts it. A custom module is out of scope for V1.
- **A section is named as its user named it, where the user did** (`sectionTitles`, by module). The name is printed as written, in the one language it was written in; with none, the section names itself as its résumé's language does. `sectionTitleIn` says which; a name that is nothing but space is none.
- **A record is `Entry<T>`: its fields and an `id` from `uid()`.** Lists keep each record's identity by that id: undo, reordering, and what is lit on the page.
- **Style belongs to the résumé, not to its template** (D5). `templateDefaults` is only what a template starts a résumé in. `defaultStyle` and `styleLimits` are the range a setting may take; the inspector and the backup reader both go by them.
- **Empty means absent, and so does hidden.** `isEntryEmpty` and `isModuleEmpty` say whether there is something to show, `isHidden` whether the user keeps a section off the page whatever it holds (`hidden`). `showsSection` asks both, and decides what reaches the page and every export. They decide; a consumer asks them instead of filtering by hand. A blank résumé's card asks `isResumeEmpty`, which is of content alone: a résumé with all its sections hidden is not blank, and its page shows the head alone.
- **A date is `YYYY-MM` or `YYYY`** (`isMonth`) and is stored as written. `formatMonth` shows it in a language; `dateStyleOf` says which: the résumé's own, judged by whether its text has a Chinese character in it.
- **A link or an address is checked by `isUrl` and `isEmail`, and opened through `toUrl`**, which adds the scheme the user left out.
- **A file name comes from `fileStem`**, never from `resume.name` directly.
- **The fonts a user may choose are `fonts`**, each with the family list the text engine resolves and the face's own ascent and descent. The measuring needs them (`layout.md`).
- **A rich text is the résumé's own shape** (D21): `RichText` in `src/domain/rich.ts`, blocks of runs, a run words with `bold`, `italic`, `underline` and `link`, a block a paragraph or an item of a bullet list (`bullet`, `level` 0 or 1; `DEPTH` is the most). The summary, a record's `description` and a school's `notes` are one. `plainRich` makes one of a text, a block a line, and `bulletRich` one of lines, a point a line; `textOf` gives its words, a block a line, and `richEmpty` says whether nothing is written in it. `tidyRich` is the one way one is kept: runs made the same way are one, a run with nothing in it is left out, a link is kept only where `safeLink` says the app opens it, a bullet goes no deeper than `DEPTH` and only inside a bullet, and nothing empty is kept but the one block of an empty text. `sameRich` compares two as they are kept. `legacyRich` reads the summary a file from before kept, a string with its `summaryBold` beside it, and `richOfJson` what a file or a paste holds, `null` where that is no rich text. `docOf` and `richOfDoc` are the way to the editor's document and back — `docOf(…, true)` starts a text of points in an item of a list — and `offsetOfPos`, `posOfOffset`, `placeAfter` and `selectionAfter` find a place in one from a place in the other (L51). All of them read a document by one walk (`placedOfDoc`), which gives every textblock its runs and the place its content begins, an empty paragraph too: a rich text keeps none, but a place in one is a place in the words (L58). `runsBetween` gives what lies between two places of a document, as the toolbar asks what a range is made of (L56). Nothing else decides what is made of a word: the field, the page and the files all ask these.
- **The levels of a language the app has a word for are `proficiencies`** (`isProficiency` says whether a level is one). The page (`layout.md`) and the fields panel both go by it; any other level is shown as it was written.

## The backup file (`src/domain/backup.ts`)

The JSON a résumé is kept in, the reading-back of what was saved, and `DataError`, the one way the app says why a file could not become a résumé.

- **A backup is `{ format: "merit-resume", version, resume }`**, written by `toBackup`. `parseBackup` also takes a plain résumé saved as JSON, without the wrapper, and refuses any other `format`.
- **Reading is forgiving; writing is exact.** `coerceResume` rebuilds a résumé from anything object-shaped: a missing or bad field becomes the empty value, a number is clamped to its range, an unknown template becomes `classic`, an unknown font gives way to the template's own, a record without an id gets a new one, and so does a record whose id another record of its list already has (edited by their ids, the two would be one). The order, the hiding and the names of the sections are read the same way: what names no section is dropped, a section named twice stands once, a name that is nothing but space is none, and a file from before them has a résumé's own. A rich text is read the same way: a block that is not one is left out, a mark that is not `true` is not made, and a file from before is read as it meant — a summary that was a string, with what it set in bold beside it under `summaryBold`, and a description that was a list of strings or a note that was a string, each a point, as the page set each. An older version or one bad field costs the user that field, not the résumé (REQ-17).
- **`DataError(problem, detail)` has five kinds**: `unsupported`, `corrupt`, `scanned`, `tooLarge`, `docx`. Every reader in `src/platform/` throws one of these, and only `src/platform/importer.tsx` turns them into words (`platform.md`). A new way to fail gets a kind here and a message there, together.
- **`coerceResume` is also how the saved library is read**, in the library store below. A change to it is a change to what every user's library looks like after an update.

## The library store (`src/store/library.ts`)

Every résumé the user has, the saving of changes to them, and the step back and forth through one résumé's changes.

- **Every change to a résumé goes through `updateResume(id, change, { coalesceKey, touch })`.** It is the one place that saves, that remembers what the résumé was for undo, and that groups typing. A résumé changed any other way is not saved and cannot be taken back.
- **`coalesceKey` names the field being changed.** Changes to the same key made within 900 ms are one step to undo; a change without a key is always its own step. Pass it for typing; leave it out for a button's action.
- **`touch: false`** marks a change that is not an edit: it does not move `updatedAt`.
- **The edits of the fields panel (`src/editor/edit.ts`) are its callers** (`screens.md`). `summary(text, apart)` and `points(module, id, field, text, apart)` carry the key of their field while the words change, so typing undoes together; with `apart` — the words the same and a mark, a list or a level changed — they have no key, so every switch is a step of its own, beside the typing before and after it (D21).
- **A change is written as it is made, or kept until the user saves** (the auto-save setting, off by default). With auto-save on, `updateResume` schedules a write 350 ms after the last change; with it off, the change stays in memory, `SaveState` is `"dirty"`, and the resume's id goes into `unsavedResumes()`, which its tab's dot and the status line read. `saveNow()` writes it, and clears them; ⌘S and leaving the app call it.
- **A write clears only what it took.** Each change kept in memory is stamped with its number; a write remembers the stamps it began with and clears those and no others. A change made while a write is on its way stays `"dirty"` after it (or `"pending"`, with auto-save on, until the next write), and is never said to be saved by the one that began before it. A resume is taken off the unsaved list when it is removed.
- **A change to the library itself is written at once**, auto-save or not: a resume added, renamed, duplicated, removed or restored has no save key of its own to wait for. **It is no save.** A resume whose changes wait is written as the device already holds it, so they reach the device by a save — ⌘S, the library's 全部保存, a close answered 保存, auto-save turned on, leaving the app — and by nothing else.
- **The store keeps what the device holds of each resume** (`written`), as it was read and as each write left it. `discardChanges(id)` puts a resume back to it, for a close answered 不保存: its changes are gone, and the steps back to them with them. A resume taken back after a deletion waits as it waited before it was thrown away.
- **Writes are serialized.** Each waits for the one before it, so an older state never lands after a newer one. `saveNow()` runs before the app leaves, however it leaves.
- **A failed save keeps what was last saved** and says so (`SaveState` is `"error"`), with a way to retry. It never writes a half state over the user's data.
- **A library that cannot be read is kept, as `merit.library.v1.damaged`**, before the app starts a new one.
- **A device with no library starts with the sample**, and writes it at once: what the app shows is what it has. A library the user emptied (`resumes: []`) is a library, and stays empty (L22). Two resumes saved with one id are two when they are read: the second takes an id of its own.
- **A name is unique in the library**: `uniqueName(base)` gives `base`, then `base 2`, `base 3` and so on. A copy is named apart from its source by it (`X (copy)`, then `X (copy) 2`); what a user types as a new name is checked against the others by the library screen (`screens.md`).
- **A removal remembers where the résumé stood**: `restoreResume(resume, at)` puts it back in that place, or first when given none.
- **Undo history is per résumé and lives in memory** (at most 100 steps). It is not saved across restarts, and it goes when the résumé goes: a deletion taken back restores the résumé without its history (`forgetHistory`).
- **`historyOf(id)` says whether one résumé can step back or forward** (tracked where it is read). The histories are kept out of signals; a version signal changes when any of them does, so that the header, which asks for the résumé in front, is told. Nothing announces "the last résumé changed": that said what another résumé could do.
- **Deep copies go through JSON** (`structuredCloneSafe`): `structuredClone` is not declared for this runtime.

## The session store (`src/store/session.ts`)

Which résumés are open as tabs and which of them, or the library, is in front. Kept on the device, so the app reopens where the user left off.

- **`openResume(id)`, `closeResume(id)` and `goToLibrary()` are the only ways the front changes.** They also persist, 200 ms later.
- **A tab is a résumé's id.** There is one tab per résumé: opening one that is open only brings it forward.
- **Closing the tab in front picks a neighbor**: the one now where it stood, else the one before it; closing the last one shows the library.
- **A tab is closed through `closeTab`** (`src/shell/actions.ts`), which asks first where the resume has changes not written. `closeResume` only closes, and is what a deletion calls: that has asked already.
- **On start, tabs whose résumé is gone are dropped.** `restoreSession` checks each id against the library.

## The settings store (`src/store/settings.ts`)

What the user chose for the app itself, the language of its words and its appearance. Kept on the device and applied again at each start.

- **Following the system is stored as `null` for the language and as `"system"` for the appearance.** `languageChoice()` gives both back in the user's terms.
- **A choice takes effect at once and is kept** (`chooseLanguage`, `chooseAppearance`): set, apply, persist. The three steps stay together.
- **Ask `inDark()` whether the app is dark now**, not `appearanceChoice()`. With `"system"` the answer follows the device (`colorScheme()`).
- **Ask `uiLanguage()` for the language the app shows**, not `languageChoice()`. With the system choice it follows the device (`deviceLanguage()`).

## Breaks when

- A field is added to `Resume`, `Basics` or a record type without the other places that list fields by hand: `emptyEntry` and `coerceResume` in `src/domain/`, and `src/editor/schema.ts`. An older library then comes back without the field.
- A section is drawn, written out or listed by its place in `modules` instead of through `sectionOrderOf`: the user's order is ignored.
- Something leaves a hidden section out by a check of its own instead of asking `showsSection`: one way out, a template's side column or an export, prints it.
- A section's name is asked of `moduleTitleIn` alone: the page or a file prints the default over the name the user gave it.
- A template is added without following the list under "Adding a template" in `layout.md`.
- Something real is put into `sample.ts` or a test fixture (L9).
- The stored shape changes and the reader is not taught the old one: every résumé saved before the change comes back with empty fields.
- A reader throws a plain `Error`: the importer can only say the file is corrupt.
- An avatar that is not a `data:image/` URL is expected to survive: it is dropped on reading, by design.
- Something changes a résumé through a signal of its own, or writes `Storage` under the library key: no save, no undo, and two writers on one key.
- Two unrelated fields share a `coalesceKey`: they undo together.
- A change that only makes something of the words is sent without `apart`: a switch of format undoes together with the letters around it.
- A rich text is tidied, sorted or compared by hand: `tidyRich` and `sameRich` are the one way, and two kept apart come to be told apart where they read the same.
- A record is asked whether it is empty by a rule of its own for a rich text: `isEntryEmpty` asks `richEmpty` of a description and of notes, and a record with points and nothing else is something to show.
- A new stored field is added without `coerceResume` knowing how to read its absence.
- A résumé is removed from the library without `closeResume`: the shell hides the tab (it checks `findResume`), but the session keeps the id until the next start.
- A write clears the unsaved list whole: a change made while it was on its way is shown as saved and is not on the device.
- A write other than a save clears what waits, or writes a resume that waits as it is: the tab says saved of what is not on the device, or the change is on the device that no one saved.
- A tab is closed through `closeResume` while its resume has changes not written: nothing asks, and the changes are left with no tab to say so.
- Something asks `historyOf` without the id of the résumé in front, or keeps a copy of its answer: the buttons say what another résumé can do.
- The active tab is set directly: it is not persisted.
- A new setting is added without all three: read in `loadSettings`, applied in `apply`, written in `persist`.
- A screen reads `appearance()` to decide on dark colors: it is wrong whenever the user chose to follow the system.

## When to update

- A module, a field, a template, a style setting or a font option is added, removed or renamed.
- A field comes to hold a rich text, or the rule of a switch of format changes: the field, the page and the files change together.
- A rule of shape changes: what counts as empty or hidden, in what order the sections come, how a section is named, how a date is written, what a link may look like.
- `BACKUP_VERSION` is bumped, or `Resume` changes in a way an old file has to survive.
- A `DataProblem` kind is added, removed or renamed.
- `SAVE_DELAY`, `UNDO_GROUP_MS` or `UNDO_LIMIT` change, or stop meaning what their names say.
- The stored shape changes: the key's version is bumped and the reader is taught the old shape, in the same change.
- What starts a library changes: no library at all, an emptied one, one in which nothing can be read.
- The store is tested in `src/store/library.test.ts`, which has `Storage` as a plain test does: what only a screen can show is tested in `src/app.test.tsx`.
- A new function changes résumés: it goes through `updateResume`, and it is named here.
- What a tab is changes, or the session comes to hold more than the open ids and the active one.
- The way a resume's unwritten changes reach the device, or are given up, changes.
- A setting is added, or the way a choice is represented changes.
