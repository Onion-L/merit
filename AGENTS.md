# merit

## What this is

merit is a local-first résumé editor: create or import a résumé, edit its eight fixed modules (the summary and a record's points can be set in bold, in italic, underlined or linked), choose a template and a style, see it laid out on A4 pages, and export a PDF, PNG, Markdown or a JSON backup. The UI is Simplified Chinese and English. Nothing leaves the device: there are no accounts, no backend and no network use.

It is an NSH (Native Shell) 0.8.1 app: TSX and Tailwind classes over signals, in a QuickJS sandbox, rendered natively (AppKit on macOS, HTML on the web) from one code base. There is no `package.json` and no npm dependency. Nothing is imported from outside `src/` except `nsh`, `nsh/base`, `nsh/desktop`, `nsh/i18n`, `nsh/test`, `nsh-extra` and `process`, `fs/promises`, `zlib`. `nsh-extra` is an NSH module the app depends on for one thing, `Share` (D22); `nsh.json`'s `dependencies` and `nsh.lock` say which.

V1 has no AI features, accounts, cloud sync, other platforms, free canvas, custom modules, OCR, `.doc` import or DOCX export.

## Commands

Everything goes through `nsh` (0.8.1). Where it is not on `PATH`, as in most non-interactive shells, it is `~/.local/bin/nsh` (L16).

| Task | Command |
|---|---|
| Type check | `nsh check`. It is the only static check: there is no linter |
| All tests | `nsh test`, headless |
| One test file | `nsh test src/layout/compose.test.ts`, or add `--filter "lies over"` |
| Tests on a real host | `nsh test --target macos` or `--target web`. It draws, and writes `.nsh/screenshots/` |
| Run the app | `nsh run` (macOS by default) or `nsh run --target web` |
| Bundle, package | `nsh build`; `nsh package --target macos` or `web` |
| Add an NSH module | `nsh add <name>[@<version>] --features <…>`. It writes `nsh.json`'s `dependencies` and `nsh.lock`, and its declarations land in `.nsh/types/`. A module is a dependency, so it has a decision first |

A test path is a file. A directory fails with "no App.tsx" (L15).

The app has Rust in it (`nsh-extra`), so a real target builds with the Rust toolchain, and the web runtime is built from source. That needs three things a fresh toolchain lacks: the target (`rustup target add wasm32-unknown-unknown`), `llvm-ar` on `PATH`, which rustup's `llvm-tools` component holds (`$(rustc --print sysroot)/lib/rustlib/aarch64-apple-darwin/bin`), and the `wasm-bindgen` command line tool of the runtime's version (`cargo install wasm-bindgen-cli --version 0.2.129 --locked`; `nsh` names the version when it is missing) (L47). The first build of a host takes minutes; the ones after do not.

## The NSH model

These hold in nearly every file. A module's document says what it adds.

- A component body runs once. State is read through signals inside JSX expressions, or in `computed` (L1).
- `class=`, `testID=` and `onPress=`. `<If>` and `<Each>` are globals, a list is keyed on `Each` itself, and text goes inside `<Text>` (L18).
- `JSX`, `Accessor`, `Signal` and `CanvasRenderingContext2D` are imported from `nsh`. `structuredClone` is not declared, so a deep copy goes through JSON.
- `.nsh/types/nsh/*.d.ts` are the declarations of the installed version. They are checked before an API is guessed.
- `capabilities` in `nsh.json` is default-deny (L14).

## Documents

Each says at its top what it is for and when to update it. `L<n>` is a lesson and `D<n>` a decision.

- **`docs/modules/INDEX.md`**: the index of the module documents, which are `conventions.md` and one document per module. Each line says what a document covers and when to read it. The line of a module is read before the module's code is changed.
- **`docs/LESSON.md`**: traps and how to recognize them. It is searched when something behaves strangely and the code looks right.
- **`docs/DECISION.md`**: the choices the code cannot explain. The entry for an area is read before proposing to change how it works.

`docs/prd.md`, `docs/implementation.md` and `docs/spike-verification.md` are working documents kept out of git (D11). They are useful, they may not be on this machine, and they are allowed to lag behind.

## Modules

Each has one document under `docs/modules/`, and the index says when to read it.

| Module | What it is |
|---|---|
| `resume` | The résumé and its state: the model, the backup file, the library with its saving and undo, the open tabs, the settings |
| `layout` | The typesetting engine: a résumé in, A4 pages out as one `Document` |
| `platform` | The edge: the PDF writer, import, export and delivery, and the web host |
| `ui` | The interface: the component kit over `nsh/base`, the design it is styled from, the app's words |
| `screens` | What the user sees: the shell, the library, the editor |

When the code and a document disagree, the code is right. The document is fixed in the same change, under the conditions it lists for its own update.
