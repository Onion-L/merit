# Index of the module documents

One document per module: where it starts, the rules it keeps and why, where it breaks, and what makes the document out of date. The documents say why things are the way they are. How each file works is in the comment at its top.

Read the document of a module before changing its code.

## Documents

- **`conventions.md`** — the rules no single module owns: style, imports, state, tests and scope. Read when adding a file or a dependency, or when wondering where something belongs.
- **`resume.md`** — the résumé and its state: the model, the rules of its shape, what is made of a text's words, the backup file, the sample, the library of résumés with its saving, its names and its undo, the open tabs, and the settings. Read before changing a module of the résumé, a field, what can be bold, a style setting, a template, anything that is stored, a way a résumé changes, what starts a library, a tab's behavior, or a setting.
- **`layout.md`** — the typesetting engine: measuring, line breaking, page cuts, the templates, and a page drawn. Read before changing anything under `src/layout/`, or adding a template.
- **`platform.md`** — the edge of the app: the PDF writer, import, export and delivery, the web host, and what a package takes from `nsh.json` (its capabilities, its icon). Read before changing anything under `src/platform/` or `web/host.js`, or `nsh.json`.
- **`ui.md`** — the interface: the component kit over `nsh/base`, the design it is styled from, and the app's words in two languages. Read before adding a component, an action, an icon, a shortcut, a color, a text style, a transition, a user-facing string, or anything that depends on the window's size.
- **`screens.md`** — the shell, the library and the editor: what the window holds, the actions on a résumé as a whole, the home screen, the edits, the fields panel, the preview and the inspector. Read before changing anything under `src/shell/`, `src/library/` or `src/editor/`.

## When to update this index

- **A document is added or removed.** The list changes in the same change. A module gets a document when it has rules of its own.
- **A document's scope moves.** The line says what a document covers and when to read it. When that stops being true, the line is wrong.
- **A line no longer makes the reader reach the document.** A pointer says what a document is and when to read it. One that only names the file is a pointer nobody follows.
