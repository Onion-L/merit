# screens

The screens and what holds them: the shell (the header, the tabs, the overlays), the library, and the editor. Starts at `src/shell/Shell.tsx` for the frame, `src/library/Library.tsx` for the home screen, and `src/editor/Editor.tsx` for the editor.

## Rules of the module

- **A screen asks; the shell shows.** A screen calls `requestExport`, `requestImport`, `requestTemplate` or `showSettings` (`src/shell/overlays.ts`), and the shell mounts each overlay once.
- **The shell saves before the app leaves**, however it leaves.
- **The library shows; it does not change.** What the user does with a résumé is in `src/shell/actions.ts` (below), and a tab opens through `openResume`. Nothing in the library writes a résumé but `saveAll`, which is there too.
- **A thumbnail is the résumé's real first page**, laid out by the engine (`laidOut` and `Sheet` from `src/layout/`), not a stored picture.
- **The editor changes a résumé in one way**: `edit(resumeId)` (`src/editor/edit.ts`), which goes to the store's `updateResume` (`resume.md`). Nothing here builds a new résumé object by hand.
- **What one open résumé keeps to itself is in `src/editor/state.ts`** (`editorState(resume)`): the zoom, what is lit, what is folded, which record's form is open, which section is being named again, the width the fields panel was dragged to, the open sheets, the page in front. It lives as long as the tab and is not saved.
- **The editor's two halves point at each other through that state.** The field with the focus is lit on the page; a record pressed on the page brings its fields into view (`reveal`).
- **State that must survive does not live in a component.** The panels are unmounted and mounted again when the window changes width, so what a component keeps is lost.
- **Keys are bound in three places.** The shell binds the app's (`appKeys` in `Shell.tsx`): new (⌘N), import (⌘I) and settings (⌘,), on every screen (D15). `Editor.tsx` binds each résumé's: undo, redo, save, export, the inspector and the zoom. Those act only on the résumé in front, and, but for save, only while no input is being typed (`when: "notEditing"`). A rich field (`RichTextField.tsx`, below) binds the third while it has the focus: undo and redo, which are the résumé's history, bound to come before the editor's own keys (L48). An editor that has the focus takes every key with a modifier: new, save and settings are bound to come before it (`overFocused`), in the field ⌘I is italic and not import, and the rest of the app's keys wait for the field to lose the focus. The fields panel is opened by its button in the narrow window. Every key a menu or a tooltip shows is bound in one of the three.

## The frame (`src/shell/`)

`Shell.tsx`, `AppHeader.tsx`, `overlays.ts` and `SettingsDialog.tsx`.

- **The shell mounts every screen and every overlay once.** The library and the editor of each open tab are all there. The one in front shows; the others are hidden, not unmounted, so where the pages were scrolled to, the zoom and what is folded survive a switch of tab.
- **An overlay is asked for through a signal in `overlays.ts`**, each with a getter that says whether it is open, a `request…` and a `close…`. A screen does not mount a dialog host of its own.
- **The header is one row of 48 points** (D14; `HEADER_ROW` in `AppHeader.tsx`). On the desktops a `TitleBar` layer fills it, so the window stays movable and the system's window controls sit at its left, the row's content starting past them; the row's first control is the library, an icon and no label, filled when it is the screen in front. Then each open résumé as a pill (the current one filled), a long name cut at 240 points and a tab no narrower than 88, and a plus after the last. At the row's right are the actions the screen in front has. A tab whose résumé has changes not written yet shows a dot (`unsavedResumes()`). Undo and redo are offered as the résumé in front can step (`historyOf(activeResumeId())`), not as the one changed last can. The row takes the background's color, and the only line is under it; nothing in it is taller than 28 points. On the web the row is the same without the controls layer and the room for it.
- **A tab keeps the room the actions need.** Its name is cut at 240 points, and tabs give up their width to fit beside one another before any is cut off. A closable tab's close button stays at its right edge, including when the name is short.
- **A tab with changes not written asks before it closes** (`closeTab` in `src/shell/actions.ts`, a question of three answers, D18): 保存 writes them, 不保存 gives them up, 取消 keeps the tab as it was. A write that fails keeps the tab open, where its status line says what went wrong. With auto-save on nothing asks: nothing waits.
- **Nothing is lost on the way out.** `saveBeforeLeaving` saves on a quit request and on the window's close press, before either goes on.
- **The settings are the language, the appearance and auto-save, and each takes effect at once.** They change through `src/store/settings.ts`, never by themselves. Auto-save is off until it is turned on; turning it on writes what was waiting.

## Actions on a résumé (`src/shell/actions.ts`)

Starting one (blank, or from a template), naming it again, copying it, throwing it away, closing it, saving what waits.

- **An action goes through the store and tells the user what it did.** It calls `addResume`, `renameResume`, `duplicateResume`, `removeResume`, `restoreResume`, `discardChanges`, `saveNow` or `closeResume` (`resume.md`), and then shows a toast (`src/ui/toast.tsx`) where there is something to say: `saveAll` says that it wrote, or that it could not. A close, a save key and a rename say nothing more than the screen already does.
- **What can be undone offers the way back from the toast.** A deletion asks first (`confirm()`); the toast that reports it carries the undo, which puts the résumé back where the list had it.
- **A new résumé opens at once**, in a tab, and says it was created.
- **A name is unique in the library.** `uniqueName` (`resume.md`) gives what a new résumé, a copy or an import is called. A rename that trims to nothing, or changes nothing, does nothing; one to a name another résumé has is refused by the library's dialog, which says why (`library.nameTaken`), and the résumé keeps its name.
- **A destructive action is marked as one**: `destructive: true` on its menu entry, `destructive` on its confirm.

## The library screen (`src/library/Library.tsx`)

- **A card shows the first page as it comes out**, 168 points wide, and under it the name and the template with when it was last edited. A blank résumé shows that it is blank instead of an empty page.
- **A resume with changes not written says so, on its card and on its row** (`未保存`, read from `unsavedResumes()`), and the toolbar has a line saying how many, with 全部保存 (`saveAll`). The library draws every resume as it is in memory, changes included: without the mark, a closed tab's changes would look saved.
- **The search matches the name, either way up** (both sides `toLocaleLowerCase`), and says so when it finds nothing. The sort is by last edit, by name or by creation. The view is cards or rows.
- **The search, the sort and the view are the screen's own state.** They are not kept, and they start over with the app.
- **A card's menu appears while the pointer is over the card**: open, rename, duplicate, delete. The card itself opens the résumé.
- **Starting a résumé** is one menu in two places (`NewResumeMenu` in `src/shell/AppHeader.tsx`): blank, from a template, or from a file. The header shows it as a plus after the last tab; the library's toolbar shows the same items under its own filled button.

## The template chooser (`src/library/TemplateChooser.tsx`)

The choice to make before starting a résumé from a template.

- **It shows each template as a small page**: the sample résumé laid out in it, by the same engine (`laidOut` and `Sheet`).
- **Choosing one starts a résumé in that template's own style** (`newFromTemplate` in `src/shell/actions.ts`): the template's default font and accent, and nothing else carried over.
- **It is asked for, not mounted.** `requestTemplate()` opens it, and the shell shows it.

## Edits (`src/editor/edit.ts`, `src/editor/schema.ts`)

- **Every edit is one call on `edit`**, and each carries the key the store groups by: typing in a field undoes as one step, and a button's action as its own.
- **The edits are**: `basics(field, value)`, `summary(text, apart)`, `points(module, id, field, text, apart)`, `undo()`, `redo()`, `field(module, id, field, value)`, `add(module)`, `insert(module, before)`, `remove(module, id)`, `move(module, id, ±1)`, `moveSection(module, before)`, `hideSection(module, hidden)`, `sectionTitle(module, title)`, `template(id)`, `style(partial, key)` and `name(name)`. A new one is added here and nowhere else.
- **A rich text is one edit, and what is made of its words is a step apart.** `summary(text, apart)` and `points(module, id, field, text, apart)` carry the key of their field, so typing in it undoes together. With `apart` the words are the same and only what is made of them changed — a mark, a list, a level — and the change has no key, so every switch is a step of its own, beside the typing before and after it (D21). `undo()` and `redo()` are the store's own, for a rich field while it has the focus: the step the header's buttons take, with the header left out (`resume.md`).
- **A résumé not yet named follows the person's name**, letter by letter, until it is named something of its own. "Not yet named" is `未命名` or `Untitled`, with or without a number, or exactly the person's name.
- **Changing the template keeps the user's style** (D5): `template()` changes that one field.
- **The form is drawn from `schema.ts`.** A field is a `FieldDef` (a key, a label key, a `kind`, and whether it is optional); a section is a `ModuleDef`. A field added to a record is one line here and its two message keys, along with the model, `emptyEntry` and `coerceResume` (`resume.md`).
- **A field's `kind` is how it is written and checked**: `text`, `email`, `url`, `month`, `rich` or `level`. A `rich` field holds a rich text (D21), and `fieldsOf` puts it after a record's lines, as the record's points (`points`).
- **Work, education and projects have a start and an end** beside their fields (`hasPeriod`), each written as a month.
- **A section is moved, hidden or named as a whole, and each is one edit.** `moveSection` puts a section before another, or at the end; `hideSection` keeps it off the page and every export or shows it again, its records untouched; `sectionTitle` sets the name its user gave it, or with `null` or nothing but space takes that name away. The three change nothing a section holds.

## The fields panel (`src/editor/FieldsPanel.tsx`, `src/editor/inputs.tsx`)

The sections as cards of rows, and the controls: a checked line, a month, a period, and a rich field — the summary, and a record's points.

- **A section folds** (`nsh/base`'s `Collapsible`, with `motion.fold`), and its title shows its name and, for a list section, how many records it has at the row's right end — where the section's tools come, over the grip (`SectionActions`), so that nothing is left empty beside it. Which sections are folded is `state.folded`, by module (`foldSection`): it survives the panel's being mounted again, and a record pressed on the page opens its section.
- **A section's rows sit in one card** (`Card`), with a line between the rows and the way to add a record as the card's last row.
- **A record is a row that opens.** Folded it is its title and a line of what it was and when (`subtitleOf`, the page's own formats); pressed it opens into its fields. Which record's form is open is `state.expanded`, by module. Its menu on the grip moves it up or down or takes it away. An empty record is allowed in the form; it is the page that leaves it out.
- **The sections after the head come in the résumé's order** (`sectionOrderOf`), the head always first.
- **A section's title row offers what can be done to the section, when the pointer is on it**: an eye, to hide it or show it; a pen, to name it again; and a grip, to drag it by. They come with the pointer and stay while the keyboard's focus is on them, and they take the place of what stands there till then — the count, or a hidden section's 已隐藏 — which gives way as they come and is back when they go; a hidden section's eye is crossed out. The head offers none of them: it is always first and always shown.
- **A section is dragged by its grip** (`src/editor/reorder.ts`). The drag is a pan on the grip, which reports where it began and where it let go; meanwhile the panel hears the pointer as it moves. A floating copy of the title follows the pointer, the title left behind is dimmed, and where the section will land is marked twice: a line above the section it goes before, or below the last one at the end, and a ring around the block it comes after, which is the one the pointer is at. The line is where the section lands, at the end of that block: with the sections open, their records may put it a long way under the pointer and out of sight, and the ring is where the pointer is. Letting go moves the section there in one edit under a layout animation; letting go where it was moves nothing, and so does letting go before the titles are measured, there being no place to go to yet. While the pointer rests at the top or the bottom of the list, the list scrolls by itself. The place is taken from where the pan let go, never from the panel's last mouse event. What the drag marks on the way is tested in `src/editor/reorder.test.ts`, from places measured for it: a headless run does not follow a drag with the mouse, and no target that draws holds one (L34, L36).
- **A hidden section is dimmed and marked 已隐藏** in place of its count, at the row's right end, and stays in the panel with everything it holds. Its mark gives way to the tools as the count does: the eye among them is crossed out.
- **A section is named again in the place of its title.** The chevron and the icon stay; a field opens where the title was, empty, with the name the page gives the section as its placeholder. Return or leaving the field keeps what was written, Escape gives the old name back. Nothing written, or the page's own name, gives the section its own name back.
- **The basics are rows of its card**: the photo on the left with the way to change it on the right, then who the person is — its name on the left, the value on the right. A value that does not read as what its field asks for is tinted, not messaged.
- **An input is checked as what it claims to be** (its `kind`): an email, a web address, a month (`YYYY-MM` or `YYYY`). What is typed is kept as typed, and the page shows it formatted.
- **A record's points are written in a rich field** (`RichTextField` with `points`, D21). A text with nothing in it starts in an item of a list, so that what is typed first is a point. Return makes the next point, Backspace at a point's start takes it out of the list, as a line with no point, Tab takes a point a level in and ⇧Tab out (the editor's list keys), and the toolbar has the list and its two levels beside the marks. The whole text is one edit, with one key.
- **A period is a start and an end.** A record marked as still current (`current`) shows no end on the page.
- **The portrait is picked with `Picker.pickImages`**, brought down to 320 points, and kept on the résumé as a data URL. It is one of `nsh/base`'s press targets, which is what makes it tappable (`ui.md`).
- **The summary and a record's points are written in a rich field** (`src/editor/RichTextField.tsx`, D21) over `nsh/base`'s `RichEditor`: the summary's in paragraphs, a record's in points (`points`). The editor is cut to what the app can show — paragraphs, bold, italic, underline and links, and bullet lists two levels deep for points — so a paste is cut to the same. Its typing rules are off: `**words**` is typed as it is written, and a mark is made with the keys or the toolbar. The text is the app's font at the size of `text-xs`, in the theme's colours, the selection in a colour of the theme's; the field's least height is 96, it grows with its text, and it never scrolls inside. A deeper point stands a step in from the one before it, by the editor on the desktops and on the web by twelve points of room the field gives each list (`classesOf`, L55).
- **The toolbar is of icons over the field** (`IconButton`, a box of 24): bold, italic, underline, a link — and, for points, the list and its two levels — clear format, and undo and redo at the end. Each is lit from the selection: over a range of text, a mark is lit where any of the range is in it (`runsBetween` over the editor's document), as the key and the tool then take the mark off the range, all of it, and set it on all of the range where none is; with a caret, as the editor reports it (L56). A tool's press takes the focus off the field, acts on the selection the field kept, and gives the field the focus and the selection back (L52).
- **A link is asked for in a dialog** (`LinkHost`, mounted once at the root as `ConfirmHost` is; `askLink`): a web address or a mail address, a bare name of a page opened over `https` and a bare mail address over `mailto` (`safeLink`), and nothing else kept, as `openUrl` in `nsh.json` opens no more. The tool opens over the first link the selection meets, and offers to take it off where it meets one; a new address is made the link's for all of its words where the selection is in one link, all of it.
- **The editor has no history of its own.** Undo and redo in the field are the résumé's, the store's, and what the résumé comes to hold goes back into the editor, its selection going with the words (`selectionAfter`). What the editor holds is said before the résumé is told of it (L49). An empty paragraph the editor holds, which the résumé does not, is a line in the words a place is found by (L58).
- **An input method's text is the editor's own to show**, and the résumé takes it when it is committed.
- **A record pressed on the page brings its points the focus** (`state.bulletFocus`, which the field's `takeFocus` reads).
- **The record with the focus is lit on the page** (`state.lit`).
- **A record pressed on the page opens its section, its row and its form.** The effect that does this (`state.toFields`, in `FieldsPanel.tsx`) writes `state.folded` and `state.expanded`; it reads them untracked, or it would wait on its own writes (L21).

## The preview and the inspector (`src/editor/Preview.tsx`, `src/editor/Inspector.tsx`)

- **The editor's columns are a `ResizablePanelGroup`** (`Editor.tsx`): the fields panel is `fixed` at the width the user last dragged it to (`state.leftWidth`, passed back as its `size`, between 220 and 480), and the page takes the rest. Until a drag it is the responsive default. In a compact window the panels are sheets, fixed at 300, and the group's left panel hides.

- **The preview lays the résumé out itself**, through `layoutResume(props.resume(), measurer)` in a `computed` that reads `fontVersion()`. It takes the résumé as an accessor and follows it, so each change shows at once.
- **The zoom is `"fit"` or a share of the page's points**, through fixed steps (`zoomSteps`). `fit` puts a whole page in view as large as the room allows, between 0.25 and 1.25. The zoom's label, pressed, goes from fit to the actual size and back.
- **The preview reports which page is in front**: the one under a line a third of the way down its viewport. The status line shows it, and where saving stands: 已保存, 未保存, 正在保存 or 保存失败, with a way to retry a failed one.
- **A press on a block brings its fields into view** (`reveal(state.toFields, ref)`), and in a compact window it opens the left sheet first. A `nonce` in the request makes asking for the same part twice ask twice.
- **The inspector changes only the template and the style**, through `edit.template` and `edit.style`: the template (each shown as the sample résumé laid out in it, the one in use ringed), and the style as rows of a card — the font (a select), then the size, the leading, the section gap and the margins as numbers typed on the row's right and clamped to `styleLimits` (the margins typed in millimeters, shown as the points they are), and a row that resets them to the template's own defaults in one edit. The accent is its own card: fourteen swatches, and the value as it may be written, applied on request. A third card previews the type as it is set, and the panel says the changes show on the A4 preview at once. The inspector offers nothing outside `styleLimits`.

## Breaks when

- A screen is unmounted when it leaves the front: its editor state goes with it.
- A second host answers one overlay: two dialogs open for one request.
- A tab's floor does not hold at the smallest window: seven résumés overlap the actions. `src/app.test.tsx` measures the row's order at 1024.
- A control in the strip stands within four points of its edges, or a row of the header takes a color of its own: the header closes in again. `src/app.test.tsx` holds both.
- An effect spreads a record signal into its own write (`state.folded.set({ ...state.folded(), ... })` in an effect that reads it): the runtime stops it with "an effect keeps changing what it reads", and what the effect was to do is left undone (L21).
- A section's fold is kept in a signal of its own component: the page cannot open it, and it is lost when the panel is mounted again.
- A toast has no action where one follows: a deletion that cannot be taken back.
- A name is written directly instead of through `renameResume`: it is not saved, and two résumés can share a name.
- A resume is marked not saved by anything but `unsavedResumes()`: the library disagrees with its tab's dot and its status line.
- A thumbnail is drawn by a second layout: it stops matching the editor's first page.
- A name is matched without folding case: "taylor" stops finding "Sam Taylor".
- A template is added without a preview in the chooser: it cannot be started from the menu.
- A field is wired into the panel by hand instead of through the schema: the record's placeholder does not know it.
- Two edits share a key by mistake, or an edit has none: undo takes back too much, or one keystroke at a time.
- A change that only makes something of the words is sent without `apart`: a switch of format undoes together with the typing around it.
- The rich field binds undo and redo without `overFocused`: the editor takes the keys for commands of its own, and the résumé's history is stepped around (L48).
- A key with a modifier is bound for the app without `overFocused`: in a rich field the editor takes it, and nothing of the app's happens.
- In the rich field what the editor holds is said after `onChange`, not before: the effect that follows the résumé reads the old value and writes the text back into the editor on every keystroke (L49).
- A test presses a tool of the rich field after Escape, to have the focus elsewhere: the selection went with the focus, and the tool meets a caret (L52).
- A test drags in the rich field twice without a rest between, or after a double or triple press: the presses are one double press, or the drag begins in the selected text and begins no selection (L59).
- The light of a mark's tool is read from `isActive` over a range: it is lit only where all of the range is in the mark, and a tool unlit takes the mark off (L56).
- A place in the editor's document is counted over the rich text, which keeps no empty paragraph: a selection placed after an undo moves on by each empty paragraph above it (L58).
- A test types paragraphs with Return in them, in one step, on the macOS host: from about the thirteenth line on, a Return lands before the last characters of a line (L54).
- A style setting is offered without its limit in `styleLimits`: the inspector and the backup reader disagree on its range.
- Return in a list does not keep the focus, or a single-line input submits and blurs: see `keepFocusOnReturn`.
- A new kind of input checks nothing, and the page formats what it is given: a wrongly written date shows on the résumé.
- The end of a drag is looked for on the press (`onPressUp`): the press is cancelled as the pan begins, and the drag ends before it has started (L32).
- A preview is bound to the pan's own value: the pan carries on from where the last drag let go, and the preview is off by that on every drag after the first (L33).
- The list is reordered as the pointer crosses each place: each crossing is an edit, and a step to undo. One drop, one edit.
- What a drag shows on the way is looked for in a picture taken on a target while the drag runs: the step is over before the picture is (L36).
- A drag in a test moves nothing though it works by hand: its distance was typed, not taken from `app.layout`, and with the sections open the next title is a long way down (L37).
- A control is shown by hover alone: the keyboard reaches what it cannot see. It shows for the focus within too.
- A section's count is laid out in its title, with a place of their own left to the tools: it stands in from the row's right end, beside an empty place. `src/app.test.tsx` measures the count's right edge against the grip's, and asks what is in view with the pointer on the row and with the focus on a tool.
- The sample has no project: a test of a section's order, hiding or name that needs every section on the page gives the résumé one.
- The zoom lives anywhere but `state.zoom`, or something that must survive a change of width is kept in a component: it is lost with the component that kept it.
- A style control clamps by numbers of its own: they drift from `styleLimits`.
- A new template has no preview in the inspector: it cannot be switched to there.

## When to update

- An overlay, a tab's behavior, a row of the header or one of the app's keys changes.
- An action on résumés is added, or the undo of one changes.
- The card, the search, the sort or the view changes.
- A template is added, or its default style changes.
- An edit, a field, a `FieldKind`, a style setting or something a section's title row offers is added.
- The menu of a record, or the keys of the points list, change.
- The rich field changes: its kit (what the editor can make), its toolbar, the way the résumé's history reaches it, or what it does with a paste, a composition or a link.
- A field comes to hold a rich text, or one stops: the schema's `kind`, the page and the files change together.
- A custom module comes (REQ-23): its text and its points are rich texts, written in the same `RichTextField`, not in a field of their own.
- The zoom steps, the way the page in front is found, a style control, or what the state holds changes.
