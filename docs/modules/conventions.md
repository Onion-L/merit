# Conventions

The rules that hold across all of `src/` and belong to no single module. A module's own rules are in its document, under `docs/modules/`.

There is no linter and no formatter here (no `package.json` to configure one), so the files are the only standard. These notes say what a file cannot say about itself.

## Style

- **Write like the file you are in.** Semicolons, double quotes, two-space indentation, trailing commas in multiline object, array and import literals. Lines are not wrapped: long JSX and call chains are normal, and an edit does not re-wrap the code around it.
- **Every module opens with a comment** saying what it is and where it sits, in plain prose. Every exported function has a one-sentence JSDoc of what it does or returns ("Gives the user a file.", "Whether the library was read from the device."). Comments say why, not what.
- **Imports are relative and extensionless** (`../domain/resume`); there are no path aliases. External modules come first. Types come on their own `import type` line, after the value import of the same module.
- **A dependency is a decision.** Nothing is imported from outside `src/` except the NSH modules (`nsh`, `nsh/base`, `nsh/desktop`, `nsh/i18n`, `nsh/test`) with the one the app depends on (`nsh-extra`, for `Share` since NSH 0.8.0 moved it out of `nsh`: D22) and `process`, `fs/promises`, `zlib`. An NSH module is added with `nsh add`, which writes `nsh.json`'s `dependencies` and `nsh.lock`. Anything else has to ship inside the app, so it gets an entry in `docs/DECISION.md` first.
- **This is NSH, not React.** `class=`, `testID=`, `onPress=`; `<If>` and `<Each>`; text inside `<Text>`.

## State and data

- A signal is private to its module and exported as a getter function; a derived value is `computed`.
- What is persisted sits under a `merit.<area>.v1` key and is read as if it were older or damaged.
- A failure reaches the user as a toast or a dialog state. There is no `console` call anywhere in the app.

## Tests

- A test sits beside the code it tests, as `*.test.ts` or `*.test.tsx`, and its name is a sentence stating the behavior.
- Changed behavior comes with a test that fails without it.
- **A test goes to the lowest layer that can show the behavior.** The domain, the platform's readers and the store are tested on their own (`Storage` answers in a plain test, as it does in an app); `src/app.test.tsx` is for what only a screen can show.
- **A file a test reads is made by hand, and small.** `src/testing/files.ts` writes a PDF from its objects and a picture as a PDF holds it, so that a test says in a line or two which quirk of a format it stands for. A PDF from a real tool is for trying the import by hand, not for a test: its bytes are not the point, and a test that leans on them says nothing.
- **A test writes a field's whole value, lets the field go before it presses the header, and closes a dialog with as many Escapes as it takes**: `write`, `leaveField` and `escapeCloses` in `src/app.test.tsx`. On a real host `app.type` writes where the caret is, at the start of a field the test focused, and the macOS host in the background drops a press on the header while a field has the focus (L25, L26). The app's tests are kept passing on the headless run and on both real hosts (`nsh test --target macos`, `--target web`): a test that passes headless has not run on a real host.
- **What is stored lands a moment before the screen says so.** A test that waits for a save waits then for what the screen says of it (`已保存`); the words read the instant the storage changed pass headless and fail on a loaded host.
- **What nothing calls goes with the last of its callers**: an export, an icon, a message key. `nsh check` cannot see these; a count of their uses can.

## Scope

V1 has no AI features, accounts or cloud sync; no target but macOS and the web; no free canvas, custom modules, OCR, `.doc` import or DOCX export (`docs/prd.md` §4.2). An entry point for any of these is out of scope.

## When to update

- In the change that makes a rule here true or false.
- When a rule becomes enforceable by a type or a test: shorten it to a pointer to that type or test.
- When a rule turns out to belong to one module: move it to that module's document. A convention is what holds everywhere.
