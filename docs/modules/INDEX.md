# Index of the module documents

Each module document gives its entry points, design choices and platform constraints. The linked tests specify observable behavior and regression cases.

Read the document of a module before changing its code.

## Documents

- **`conventions.md`** — the rules no single module owns: style, imports, state, tests and scope. Read when adding a file or a dependency, or when wondering where something belongs.
- **`resume.md`** — read before changing résumé fields, file or storage shapes, save and undo logic, tabs or settings. See the [backup](../../src/domain/resume.test.ts), [rich text](../../src/domain/rich.test.ts), [library](../../src/store/library.test.ts) and [session](../../src/store/session.test.ts) tests.
- **`layout.md`** — read before changing text measurement, lines, page cuts or rendering, or adding a template. See the [layout tests](../../src/layout/compose.test.ts).
- **`platform.md`** — read before changing import, export, the web host or packaging. See the [document reader](../../src/platform/office.test.ts), [Markdown](../../src/platform/markdown.test.ts), [PDF](../../src/platform/pdf.test.ts), [PNG export](../../src/platform/exports.test.ts) and [delivery and archive](../../src/platform/files.test.ts) tests.
- **`ui.md`** — read before changing shared controls, tokens, shortcuts, window breakpoints or app copy. See the [language and time format tests](../../src/i18n/index.test.ts) and [app tests](../../src/app.test.tsx).
- **`screens.md`** — read before changing the shell, library or editor. See the [app](../../src/app.test.tsx), [editing](../../src/editor/edit.test.ts) and [section drag](../../src/editor/reorder.test.ts) tests.

## When to update this index

- **A document is added or removed.** The list changes in the same change. A module gets a document when it has rules of its own.
- **A document's scope moves.** The line says what a document covers and when to read it. When that stops being true, the line is wrong.
- **A line no longer makes the reader reach the document.** A pointer says what a document is and when to read it. One that only names the file is a pointer nobody follows.
