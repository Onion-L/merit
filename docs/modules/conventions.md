# Conventions

The rules that hold across all of `src/` and belong to no single module. A module's own rules are in its document, under `docs/modules/`.

There is no linter and no formatter here (no `package.json` to configure one), so the files are the only standard. These notes say what a file cannot say about itself.

## Style

- **Write like the file you are in.** Semicolons, double quotes, two-space indentation, trailing commas in multiline object, array and import literals. Lines are not wrapped: long JSX and call chains are normal, and an edit does not re-wrap the code around it.
- **Every module opens with a comment** saying what it is and where it sits, in plain prose. Every exported function has a one-sentence JSDoc of what it does or returns ("Gives the user a file.", "Whether the library was read from the device."). Comments say why, not what.
- **Imports are relative and extensionless** (`../domain/resume`); there are no path aliases. External modules come first. Types come on their own `import type` line, after the value import of the same module.
- **A dependency is a decision.** Allowed external imports and NSH runtime rules are defined in [AGENTS.md](../../AGENTS.md); any new dependency requires an entry in [DECISION.md](../DECISION.md) first (and `nsh add` for NSH modules).

## State and data

- A signal is private to its module and exported as a getter function; a derived value is `computed`.
- What is persisted sits under a `merit.<area>.v1` key and is read as if it were older or damaged.
- A failure reaches the user as a toast or a dialog state. There is no `console` call anywhere in the app.

## Tests

- A test sits beside the code it tests, as `*.test.ts` or `*.test.tsx`, and its name is a sentence stating the behavior.
- Changed behavior comes with a test that fails without it.
- **Use the lowest layer that proves the behavior.** Use `src/app.test.tsx` when the screen, interaction or host is part of the behavior.
- **A file a test reads is made by hand, and small.** `src/testing/files.ts` writes a PDF from its objects and a picture as a PDF holds it, so that a test says in a line or two which quirk of a format it stands for. A PDF from a real tool is for trying the import by hand, not for a test: its bytes are not the point, and a test that leans on them says nothing.
- **Run host-sensitive checks on macOS and Web.** Read app state through the NSH handle. Imported modules in the runner are separate instances from the app's. Probe the capability a check needs, such as a screenshot or a simulated picker.
- **Wait for the observable result.** For a save, check both the stored value and any save status the user relies on. `app.texts()` returns whole text nodes. Use substring matching when looking for part of one.
- **What nothing calls goes with the last of its callers**: an export, an icon, a message key. `nsh check` cannot see these; a count of their uses can.

## Documentation

- **Tests verify *what*; docs explain *why*.** Do not repeat behavioral descriptions in both. Docs should reference tests for verification.
- **Module docs** cover: responsibilities, architecture boundaries, when to change, test references. Keep implementation details in code comments.
- **Decision docs** cover: context, decision, why, alternatives, consequences. Never delete; mark superseded instead.
- **Link from docs to tests** using relative paths: "See [library tests](../../src/store/library.test.ts) for save state behaviors."
- **When a rule is enforceable by a type or a test**, shorten it to a pointer to that type or test.

## When to update

- In the change that makes a rule here true or false.
- When a rule becomes enforceable by a type or a test: shorten it to a pointer to that type or test.
- When a rule turns out to belong to one module: move it to that module's document. A convention is what holds everywhere.
