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
- **Keys are bound in two places.** The shell binds the app's (`appKeys` in `Shell.tsx`): new (⌘N), import (⌘I) and settings (⌘,), on every screen and wherever the focus is (D15). `Editor.tsx` binds each résumé's: undo, redo, save, export, the inspector and the zoom. Those act only on the résumé in front, and only while no input is being typed (`when: "notEditing"`) — but save, which works wherever the focus is (`when: "always"`). The summary's field binds a third set, its own, while it has the focus (`rich.tsx` below): ⌘B, and undo and redo, which an input keeps for its own text otherwise; the newest binding of a key is the one that fires. ⌘B sets bold in the summary and toggles no panel (REQ-20): the fields panel is opened by its button in the narrow window. Every key a menu or a tooltip shows is bound in one of the three.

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
- **The edits are**: `basics(field, value)`, `summary(text, bold)`, `summaryBold(spans)`, `undo()`, `redo()`, `field(module, id, field, value)`, `add(module)`, `insert(module, before)`, `remove(module, id)`, `move(module, id, ±1)`, `bullets(module, id, lines)`, `moveSection(module, before)`, `hideSection(module, hidden)`, `sectionTitle(module, title)`, `template(id)`, `style(partial, key)` and `name(name)`. A new one is added here and nowhere else.
- **The summary's words and its bold are two edits.** `summary(text, bold)` is the text as it was typed or pasted: its bold follows the text through the change (`spansAfterEdit`) unless the change brings its own, as a paste does, and it carries the key `summary`, so typing undoes together. `summaryBold(spans)` is one switch of bold over the selection: a step of its own, never grouped with the typing before or after it. `undo()` and `redo()` are the store's own, for the summary's field while it has the focus: the step the header's buttons take, with the header left out (`resume.md`).
- **A résumé not yet named follows the person's name**, letter by letter, until it is named something of its own. "Not yet named" is `未命名` or `Untitled`, with or without a number, or exactly the person's name.
- **Changing the template keeps the user's style** (D5): `template()` changes that one field.
- **The form is drawn from `schema.ts`.** A field is a `FieldDef` (a key, a label key, a `kind`, and whether it is optional); a section is a `ModuleDef`. A field added to a record is one line here and its two message keys, along with the model, `emptyEntry` and `coerceResume` (`resume.md`).
- **A field's `kind` is how it is written and checked**: `text`, `email`, `url`, `month`, `bullets` or `level`.
- **Work, education and projects have a start and an end** beside their fields (`hasPeriod`), each written as a month.
- **A section is moved, hidden or named as a whole, and each is one edit.** `moveSection` puts a section before another, or at the end; `hideSection` keeps it off the page and every export or shows it again, its records untouched; `sectionTitle` sets the name its user gave it, or with `null` or nothing but space takes that name away. The three change nothing a section holds.

## The fields panel (`src/editor/FieldsPanel.tsx`, `src/editor/inputs.tsx`)

The sections as cards of rows, and the controls: a checked line, a month, a period, a list of points.

- **A section folds** (`nsh/base`'s `Collapsible`, with `motion.fold`), and its title shows its name and, for a list section, how many records it has at the row's right end. Which sections are folded is `state.folded`, by module (`foldSection`): it survives the panel's being mounted again, and a record pressed on the page opens its section.
- **A section's rows sit in one card** (`Card`), with a line between the rows and the way to add a record as the card's last row.
- **A record is a row that opens.** Folded it is its title and a line of what it was and when (`subtitleOf`, the page's own formats); pressed it opens into its fields. Which record's form is open is `state.expanded`, by module. Its menu on the grip moves it up or down or takes it away. An empty record is allowed in the form; it is the page that leaves it out.
- **The sections after the head come in the résumé's order** (`sectionOrderOf`), the head always first.
- **A section's title row offers what can be done to the section, when the pointer is on it**: an eye, to hide it or show it; a pen, to name it again; and a grip, to drag it by. They come with the pointer and stay while the keyboard's focus is on them; a hidden section keeps its eye in view, with an eye that is crossed out. The head offers none of them: it is always first and always shown.
- **A section is dragged by its grip** (`src/editor/reorder.ts`). The drag is a pan on the grip, which reports where it began and where it let go; meanwhile the panel hears the pointer as it moves. A floating copy of the title follows the pointer, the title left behind is dimmed, and where the section will land is marked twice: a line above the section it goes before, or below the last one at the end, and a ring around the block it comes after, which is the one the pointer is at. The line is where the section lands, at the end of that block: with the sections open, their records may put it a long way under the pointer and out of sight, and the ring is where the pointer is. Letting go moves the section there in one edit under a layout animation; letting go where it was moves nothing, and so does letting go before the titles are measured, there being no place to go to yet. While the pointer rests at the top or the bottom of the list, the list scrolls by itself. The place is taken from where the pan let go, never from the panel's last mouse event. What the drag marks on the way is tested in `src/editor/reorder.test.ts`, from places measured for it: a headless run does not follow a drag with the mouse, and no target that draws holds one (L34, L36).
- **A hidden section is dimmed and marked 已隐藏** in place of its count, and stays in the panel with everything it holds.
- **A section is named again in the place of its title.** The chevron and the icon stay; a field opens where the title was, empty, with the name the page gives the section as its placeholder. Return or leaving the field keeps what was written, Escape gives the old name back. Nothing written, or the page's own name, gives the section its own name back.
- **The basics are rows of its card**: the photo on the left with the way to change it on the right, then who the person is — its name on the left, the value on the right. A value that does not read as what its field asks for is tinted, not messaged.
- **An input is checked as what it claims to be** (its `kind`): an email, a web address, a month (`YYYY-MM` or `YYYY`). What is typed is kept as typed, and the page shows it formatted.
- **A list of points is typed like a list.** Return adds a point and keeps the focus there, Backspace on an empty point takes it away, and Alt+↑ and Alt+↓ move it. The whole list is one edit, with one key.
- **A period is a start and an end.** A record marked as still current (`current`) shows no end on the page.
- **The portrait is picked with `Picker.pickImages`**, brought down to 320 points, and kept on the résumé as a data URL. It is one of `nsh/base`'s press targets, which is what makes it tappable (`ui.md`).
- **The summary is written in a field of its own** (`src/editor/rich.tsx`, `BoldTextArea`), the one text that can be set in bold in part (D20). An `Input` draws nothing of its text: its text is transparent, and what is read is a `<Text>` over it with the same words, the same font, the same 15-point line height and the same room around them (L39). The input keeps the caret, the selection, the typing and the input method; the text takes no press and no selection, so what lands on it lands on the input.
- **What is bold is drawn in the page's bold face and tracked back to the width the input's text has** (`trackingOf`): the bold face is some two per cent wider, and were the run laid out at its own width the lines would break elsewhere than the input's, and the caret would land beside other words. The tracking is what the measurer says the run gained, a character at a time, after the app's fonts are there. In the field the lines break where the input's do, and the caret stands where each run ends.
- **The field grows with its text** and never scrolls inside: it is as tall as the taller of what the text and the input laid out, over a least height of 96.
- **Bold is switched over the selection** (`toggleBold`, `src/domain/bold.ts`): by ⌘B, or by the button over the field. The button is on when a character of the selection is bold, and says that a press then takes the bold off the whole selection; with nothing selected it is not offered, and ⌘B does nothing. Pressed after it has taken the focus off the input, the button acts on the selection the input last had, and gives the input the focus and the selection back.
- **A paste brings the bold it had** (`readPaste`, `src/editor/paste.ts`): rich text that says where it is bold is read for it, and anything else is read for Markdown's `**`; the input inserts nothing of its own (`pasteBehavior: "report"`), what was read goes in as the user's edit, and its runs go with it. Asterisks that are typed are characters, and set nothing in bold.
- **An input method's text is shown where the composition stands**, in place of what was selected, marked with a line, while the composition goes on (`withMark`, `src/domain/bold.ts`). Where it stands is told from the last two selections the input reported and when: macOS moves the caret on to the end of what it composes and tells of that selection together with the composition, a fifth of a millisecond later (L44). On macOS the summary is the résumé's until the text is committed. A browser reports each step of the composition as typed text, in `onChange`, as it does for every input of the app: there the mark stays on the text while the text holds it, and the summary, the page and what is saved hold the text as it stands until the composition ends; the browser's runtime gives the app no key while a composition goes on.
- **The selection of the summary's input is given a colour of the theme's** (`selection:bg-info`): macOS draws an input's selection over everything under the input, the text read included, and its own colour is opaque there (L40).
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
- A switch of bold goes through `summary(...)`, or with the key `summary`: it undoes together with the typing around it.
- The summary's field binds undo and redo without `when: "always"`: the input keeps the keys for its own text, and the header's history is stepped around.
- The summary's text and its input are set in different line heights, or the input's by a `leading-*` class and not `leading-[15px]`: on macOS the typed text keeps its font's 15 points, and the caret stands beside the words (L39).
- A bold run is drawn in the field without `trackingOf`, or tracked by a number typed for it: the words after it stand beside the caret, and a line breaks elsewhere than the input's.
- A width is taken for the field without reading `fontVersion()`, or before the fonts are there: it is taken in the system font, and the tracking is wrong all day (L2).
- The summary's input is left to the platform's own selection colour: on macOS the selection is opaque and the selected words go under it (L40).
- A composition is placed at the selection as it stands when `onCompositionChange` comes: on macOS the caret has moved on to the end of what is composed already, and the mark is drawn beside other words (L44).
- The mark of a composition is cleared on every `onChange`: a browser reports each step of the composition there, and the text being made loses its line, or is drawn twice.
- A composition's place is told by how far the caret moved alone, without when the selection was told: where a platform tells of the composition after the typing moved the caret on by as many characters, the typing's caret is taken for the composition's (L44).
- A composition is tested only at the end of a text: the end is right wherever the caret was told to be, and the place is not tested at all (L44).
- The text over the input takes presses or a selection of its own (`pointerEvents`, `selectable`): the words can no longer be dragged over, and what is read is selected apart from what is edited.
- A paste into the summary is left to the input to insert (`pasteBehavior` left out): what it brought in bold is lost, and its `**` go in as characters.
- ⌘B is bound again outside the summary's field with `when: "always"`: it fires beside the field's own binding, the newer of the two, and does two things at once.
- A style setting is offered without its limit in `styleLimits`: the inspector and the backup reader disagree on its range.
- Return in a list does not keep the focus, or a single-line input submits and blurs: see `keepFocusOnReturn`.
- A new kind of input checks nothing, and the page formats what it is given: a wrongly written date shows on the résumé.
- The end of a drag is looked for on the press (`onPressUp`): the press is cancelled as the pan begins, and the drag ends before it has started (L32).
- A preview is bound to the pan's own value: the pan carries on from where the last drag let go, and the preview is off by that on every drag after the first (L33).
- The list is reordered as the pointer crosses each place: each crossing is an edit, and a step to undo. One drop, one edit.
- What a drag shows on the way is looked for in a picture taken on a target while the drag runs: the step is over before the picture is (L36).
- A drag in a test moves nothing though it works by hand: its distance was typed, not taken from `app.layout`, and with the sections open the next title is a long way down (L37).
- A control is shown by hover alone: the keyboard reaches what it cannot see. It shows for the focus within too.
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
- The way the summary is drawn over its input changes: its line height, its room, the tracking of its bold, its selection colour, where a composition is drawn, or the keys it binds while it has the focus.
- A field other than the summary comes to be set in bold in part.
- The zoom steps, the way the page in front is found, a style control, or what the state holds changes.
