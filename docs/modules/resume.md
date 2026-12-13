# resume

The résumé itself and the state the app keeps. Starts at `src/domain/resume.ts`; persisted state lives under `src/store/`.

## Rules of the module

- **`domain` knows nothing about screens or storage.** It imports from no other folder under `src/`, giving layout, exports, imports and UI one shared data shape.
- **The sample is fictional and stays so** ([D9](../DECISION.md#d9--the-sample-r-sum-is-fictional-and-stays-so)): no real person, company, contact or third-party photo.
- **Signals are private; getter functions are exported** (each noted "(tracked where it is read)"), so consumers subscribe without mutating state directly.
- **Each store owns its `merit.<area>.v1` key** (`library`, `session`, `settings`) and reads storage defensively as if older or damaged.
- **`src/store/index.ts` is the only start-up**: installs translations, loads settings, loads library and session together, restores tabs, then waits for fonts.

See tests for behavioral verification:
- [backup and migration](../../src/domain/resume.test.ts)
- [rich text and selection mapping](../../src/domain/rich.test.ts)
- [library store](../../src/store/library.test.ts)
- [session store](../../src/store/session.test.ts)

## The model (`src/domain/resume.ts`, `rich.ts`)

- **Fixed module set**: `basics` is always first; the other seven (`orderedModules`) follow the résumé's `sectionOrder`, filled in by `sectionOrderOf` when missing ([D19](../DECISION.md#d19--a-r-sum-s-sections-are-its-user-s-to-order-to-hide-and-to-name)).
- **The head's extras**: `basics.extras` holds up to four entries of the user's own, a label and a value ([D28](../DECISION.md#d28--the-head-carries-up-to-four-label-value-entries-of-the-user-s)). A pair with a side empty renders nowhere and is nothing to emptiness; both sides in, the head says it on its contacts line in every template, and its words say the résumé's language. See [backup and migration](../../src/domain/resume.test.ts).
- **The head's photo**: `basics.showAvatar` says whether the head draws the photo it keeps ([D29](../DECISION.md#d29--the-head-s-photo-is-its-resume-s-to-show-and-every-template-draws-it-at-one-size)). Hiding it is nothing to emptiness — the photo's data stays, and every template draws it at one size while it is shown; a file from before the switch reads as shown. See [backup and migration](../../src/domain/resume.test.ts).
- **Modules of the user's own** ([D27](../DECISION.md#d27--a-module-of-the-user-s-own-is-a-section-of-the-resume-in-one-of-the-two-shapes-its-sections-already-take)): `custom` holds them — a text in paragraphs or records like a project's — and their ids stand in `sectionOrder` and `hidden` beside the built-ins' names (`SectionKey`). A custom section names itself its own `title`; `sectionTitles` names built-ins only. Emptiness and the résumé's language read them as they read the built-ins (`isModuleEmpty`, `isResumeEmpty`, `dateStyleOf`).
- **User section titles**: `sectionTitles` overrides a module's title in the language written; blank/absent titles fall back via `sectionTitleIn` to the résumé's own language.
- **Record identity**: every list record is `Entry<T>` with an `id` from `uid()`, used across undo, reordering and preview block matching.
- **Style belongs to the résumé** ([D5](../DECISION.md#d5--style-belongs-to-the-r-sum-not-to-its-template)): `templateDefaults` is only an initial preset; `defaultStyle` and `styleLimits` govern both the inspector and backup coercion, and `readabilityLimits` caps automatic one-page tightening ([D26](../DECISION.md#d26--one-page-fitting-steps-down-to-fixed-readability-bounds-and-stores-nothing-beside-the-style)).
- **A density is read off the style's numbers, not kept beside them** ([D25](../DECISION.md#d25--a-density-is-read-off-the-style-s-numbers-not-kept-beside-them)): `densityPresets` holds what each of the three sets and `densityOf(style)` says which one a style reads as. Nothing of it is stored, so the backup format and `coerceResume` have no field for it. See [backup and migration](../../src/domain/resume.test.ts).
- **Visibility vs emptiness**: `isEntryEmpty` / `isModuleEmpty` and `isHidden` combine in `showsSection` to decide what reaches pages and exports. `isResumeEmpty` checks content alone (hiding all sections does not make a résumé blank).
- **Dates and fonts**: dates are stored as `YYYY-MM` or `YYYY` (`isMonth`) and formatted via `formatMonth` in the résumé's own language (`dateStyleOf`). `fonts` pairs family lists with ascent/descent fallbacks for the measurer.
- **Rich text (`src/domain/rich.ts`)**: owns normalization (`tidyRich`), comparison (`sameRich`), legacy migration (`legacyRich`), and `RichEditor` document/selection mapping ([D21](../DECISION.md#d21--a-rich-text-is-the-r-sum-s-own-shape-and-its-field-is-nsh-base-s-richeditor-under-the-r-sum-s-one-history)). A run may carry a `size`, the points of the page, one of `richSizes`; a block an `align`, and only where the user chose one — the template places a block it says nothing of ([D37](../DECISION.md#d37--a-run-s-size-is-the-page-s-points-and-a-block-s-place-is-the-user-s-where-they-say-it)). A block is a paragraph or an item of a list, `list: "bullet" | "ordered"`, two levels deep; the number of a numbered item is the list's (`numbersOf`), counted the same for the page, the exports, the Markdown and the field, so it is never part of the words ([D36](../DECISION.md#d36--a-list-is-a-bullet-s-or-one-that-numbers-its-items)).

## The backup file (`src/domain/backup.ts`)

- **Backup envelope**: `{ format: "merit-resume", version, resume }` written by `toBackup`; `parseBackup` also accepts an unwrapped plain résumé JSON object and rejects foreign `format` values.
- **Shared coercion**: `coerceResume` reads both backups and persisted library storage so old shapes upgrade gracefully.
- **Typed parse failures**: `DataError(problem, detail)` has five kinds (`unsupported`, `corrupt`, `scanned`, `tooLarge`, `docx`). Readers in `src/platform/` throw these, and `src/platform/importer.tsx` maps them to user-facing messages.

## The stores (`src/store/`)

- **Library (`library.ts`)**: every résumé edit goes through `updateResume(id, change, { coalesceKey, touch })`, which owns dirty tracking (`SaveState`), per-résumé in-memory undo/redo history, and typing coalescing (`UNDO_GROUP_MS`, `UNDO_LIMIT`, `SAVE_DELAY`).
  - Writes are serialized so older writes cannot overwrite newer ones; failed writes retain the last good state and surface `"error"`.
  - Unsaved edits stay in memory when auto-save is off (`unsavedResumes()`), must not be flushed by unrelated library mutations, and are rolled back from the `written` snapshot if discarded ([D18](../DECISION.md#d18--a-tab-with-changes-not-written-asks-before-it-closes)).
  - Undo history is per résumé (`historyOf(id)` tracks active history without cross-résumé churn) and is cleared via `forgetHistory` when permanently dropped. Deep copies use `structuredCloneSafe` (JSON round-trip).
  - What the device holds is read defensively through the same `coerceResume` as a backup file: a library kept by the first version opens with today's fields and defaults. See [library tests](../../src/store/library.test.ts), and [the V1.1 flows](../../src/flow.test.tsx) for the whole feature set taken through the app and its files.
- **Session (`session.ts`)**: `openResume`, `closeResume` and `goToLibrary` are the only mutators of tab/front state and debounce persistence. Dirty-tab confirmation happens in `closeTab` ([screens.md](screens.md)), not `closeResume`.
- **Settings (`settings.ts`)**: `"system"` appearance and `null` language follow device state; mutations (`chooseLanguage`, `chooseAppearance`) keep set + apply + persist atomic. Consumers read `inDark()` / `uiLanguage()` rather than raw choices.

## Breaks when

- A field is added to `Resume`, `Basics` or a record type without updating `emptyEntry` (or `emptyCustomRecord`), `coerceResume` in `src/domain/` and `src/editor/schema.ts`. A basics change owes the coercion the extras' four-cap too; the extras are not a `FieldDef` — the panel draws them by hand, as it draws the photo row, while the photo's switch, `showAvatar`, is the inspector's, which the coercion reads and `schema.ts` never will ([D28](../DECISION.md#d28--the-head-carries-up-to-four-label-value-entries-of-the-user-s), [D29](../DECISION.md#d29--the-head-s-photo-is-its-resume-s-to-show-and-every-template-draws-it-at-one-size)).
- A density's number stands outside `styleLimits`: the reader clamps it, and a résumé set in that density reads back as none.
- `readabilityLimits` drops outside `styleLimits`: backup coercion would clamp an auto-fitted style back to inspector limits.
- The stored shape changes without incrementing the storage key version or teaching `coerceResume` the prior shape.
- A reader throws a plain `Error` instead of `DataError` (surfaces as generic corruption).
- Code mutates a résumé outside `updateResume`, or writes `merit.library.v1` directly (breaks undo, dirty state and write serialization).
- Unrelated fields share a `coalesceKey`, or rich text is normalized/compared outside `tidyRich` / `sameRich`.
- A list's number is written into a block's runs, or read from anywhere but `numbersOf`, so two of the page, the exports, the Markdown and the field disagree on what an item is called.
- A résumé is removed from the library without calling `closeResume`, or `active` tab state is set without going through `session.ts`.
- A setting is added without updating all three steps (`loadSettings`, `apply`, `persist`), or UI reads `appearanceChoice()` instead of `inDark()`.

## When to update

- A module, field, template, style limit, density, font option or rich-text field changes.
- `BACKUP_VERSION`, storage key versions or `DataProblem` kinds change.
- Store boundaries (`updateResume`, `written` snapshot, `session.ts`, `settings.ts`) or coalescing/save guarantees change.
