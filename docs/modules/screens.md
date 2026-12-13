# screens

The screens and what holds them: the shell (header, tabs, overlays), the library and the editor. Starts at `src/shell/Shell.tsx` for the frame, `src/library/Library.tsx` for the home screen, and `src/editor/Editor.tsx` for the editor.

## Rules of the module

- **A screen asks; the shell shows.** Screens trigger overlays through `src/shell/overlays.ts` (`requestExport`, `requestImport`, `requestTemplate`, `showSettings`), and `Shell.tsx` mounts each screen and overlay once (inactive tabs stay hidden, not unmounted).
- **State that must survive layout changes lives outside panel components.** Window threshold changes (`src/ui/window.ts`) unmount and remount editor panels into compact sheets, so per-tab UI state (zoom, highlighted block, collapsed sections, panel width, active sheet/page, shared layout/page analysis, dismissed sparse-page notice, and fingerprinted one-page limit notice) lives in `src/editor/state.ts` (`editorState`). Ephemeral view filters (library search, sort, view mode) stay local to `Library.tsx` and reset on restart.
- **Screens never mutate résumés directly.** Library/tab actions route through `src/shell/actions.ts` → store; editor changes route through `edit(resumeId)` (`src/editor/edit.ts`) → `updateResume` ([resume.md](resume.md)).
- **Thumbnails and previews share the single layout engine.** Both the library cards, template chooser and editor preview render `laidOut` / `Sheet` from `src/layout/` ([D3](../DECISION.md#d3--one-layout-for-the-preview-and-paginated-exports)).
- **Key bindings live with their scope.** `Shell.tsx` binds app-wide shortcuts (`appKeys`, [D15](../DECISION.md#d15--the-keys-a-menu-shows-are-bound-the-shell-s-for-the-app-the-editor-s-for-a-r-sum)), `Editor.tsx` binds résumé shortcuts, and `RichTextField.tsx` binds store undo/redo while the field is focused — and, in a text of points, the list's Tab and Shift-Tab — before the editor's own keys ([D21](../DECISION.md#d21--a-rich-text-is-the-r-sum-s-own-shape-and-its-field-is-nsh-base-s-richeditor-under-the-r-sum-s-one-history)).

See tests for behavioral verification:
- [app tests](../../src/app.test.tsx)
- [the V1.1 flows, end to end](../../src/flow.test.tsx)
- [page analysis and one-page fitting](../../src/layout/pageAnalysis.test.ts)
- [editing and undo grouping](../../src/editor/edit.test.ts)
- [section drag calculation](../../src/editor/reorder.test.ts)
- [visual tour](../../src/dev/tour.test.tsx)

## Shell and actions (`src/shell/`)

- **Header**: one `48pt` row (`HEADER_ROW` in `AppHeader.tsx`, [D14](../DECISION.md#d14--the-header-is-one-row)) backed by a desktop `TitleBar` layer so the window remains draggable around controls.
- **Unsaved changes and exit**: `closeTab` (`actions.ts`) prompts before closing a dirty tab ([D18](../DECISION.md#d18--a-tab-with-changes-not-written-asks-before-it-closes)), whereas `closeResume` (`session.ts`) assumes confirmation or deletion already occurred. `saveBeforeLeaving` owns the distinction between a window's close (the app stays available from the Dock) and an explicit quit. Keeping the window alive preserves its editor state; see the [app tests](../../src/app.test.tsx) for the save and lifecycle behavior.
- **Feedback**: user-initiated library actions call the store, preserve unique names via `uniqueName`, mark destructive actions explicitly, and report outcomes via `toast`.

## Editor and fields (`src/editor/`)

- **Schema-driven form**: `src/editor/schema.ts` (`ModuleDef`, `FieldDef`) defines fields and sections for the panel rather than wiring fields by hand.
- **The basics card's hand-drawn rows**: the photo row and the head's extras' rows are drawn by hand in `FieldsPanel.tsx` — a pair of inputs and a per-entry menu are no `FieldDef` ([D28](../DECISION.md#d28--the-head-carries-up-to-four-label-value-entries-of-the-user-s), [D29](../DECISION.md#d29--the-head-s-photo-is-its-resume-s-to-show-and-every-template-draws-it-at-one-size)) — while `basicFields` stays the one way for every other field of the head. The photo's switch is the inspector's alone, not the row's.
- **History grouping**: `edit.ts` passes `coalesceKey` for typing so keystrokes undo together, and omits it (`apart`) for formatting/list/structural actions so they step independently under the résumé's single undo stack ([D21](../DECISION.md#d21--a-rich-text-is-the-r-sum-s-own-shape-and-its-field-is-nsh-base-s-richeditor-under-the-r-sum-s-one-history)).
- **Rich toolbar and links**: toolbar actions preserve/restore field focus and act on the saved selection; link URLs are normalized and constrained by `safeLink` (`https`, `http`, `mailto`). A size is the page's points, named in the toolbar by the size the text would print in, and a place is the block's, chosen from the toolbar's menu with the template's own place among its items ([D37](../DECISION.md#d37--a-run-s-size-is-the-page-s-points-and-a-block-s-place-is-the-user-s-where-they-say-it)).
- **The editor holds what the résumé keeps.** The editor's schema lets a list go as deep as it likes, where a rich text keeps `DEPTH` levels (`src/domain/rich.ts`): the list's keys and its tools are one way in the field, and a document that holds more — as a paste brings in — is made again from the résumé, its selection going with the words.
- **Drag**: `src/editor/reorder.ts` isolates target-index and auto-scroll calculations from pointer/pan events in `FieldsPanel.tsx`. A section is dragged by its title's grip and a record by its row's grip, and a record is taken away from the button beside that grip.
- **A module of the user's own is a section like the others** ([D27](../DECISION.md#d27--a-module-of-the-user-s-own-is-a-section-of-the-resume-in-one-of-the-two-shapes-its-sections-already-take)): the panel's rows, tools and drag read it through the section key, and its name, its hiding and its place ride the résumé's own fields. It is made from a dialog at the panel's foot (`addingModule` lives in `editorState`, so the dialog survives the panel's remounting), and taken away from its title row at once: the module, its place and its hiding are captured before `removeCustom`, and the toast's 撤销 writes them back in one edit — not `undo()`, which steps the whole résumé back and would take back what the user typed while the toast stood. See [editing tests](../../src/editor/edit.test.ts) and [app tests](../../src/app.test.tsx).

## Breaks when

- A second host renders an overlay signal: two dialogs open for one request.
- Ephemeral editor state (folds, panel widths, zoom, open sheets) lives inside a responsive panel component: it disappears when crossing a window breakpoint.
- A screen builds a thumbnail or preview outside `src/layout/`, or mutates a résumé outside `edit.ts` / `actions.ts` (bypassing undo, dirty tracking and layout parity).
- A field is wired into `FieldsPanel.tsx` by hand instead of through `schema.ts`.
- A control is revealed only on hover with no keyboard/focus path, or a style control clamps with numbers different from `styleLimits`.

## When to update

- Overlay hosting, tab/exit lifecycle or keybinding scopes change.
- State ownership moves between components, `editor/state.ts` and `src/store/`.
- `schema.ts` / `edit.ts` boundaries or rich-field/history integration change.
