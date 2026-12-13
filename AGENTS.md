# merit

## What this is

merit is a local-first résumé editor: create or import a résumé, edit its eight fixed modules (the summary, the skills and a record's points can be set in bold, in italic, underlined, linked, in a size of their own and at a place the user picks), choose a template and a style, see it laid out on A4 pages, and export a PDF, PNG, Markdown or a JSON backup. The UI is Simplified Chinese and English. Nothing leaves the device: there are no accounts, no backend and no network use.

It is an NSH (Native Shell) 0.8.1 app: TSX and Tailwind classes over signals, in a QuickJS sandbox, rendered natively (AppKit on macOS, HTML on the web) from one code base. The app has no `package.json` and no npm dependency. Nothing is imported from outside `src/` except `nsh`, `nsh/base`, `nsh/desktop`, `nsh/i18n`, `nsh/test`, `nsh-extra`, `merit-native` and `process`, `fs/promises`, `zlib`. `nsh-extra` is an NSH module the app depends on for one thing, `Share` (D22); `merit-native` is the app's own Rust crate under `ext/merit-native`, for the system's save panel (D31). `nsh.json`'s `dependencies` and `nsh.lock` say which.

## Commands

The app's commands go through `nsh` (0.8.1). Use `~/.local/bin/nsh` when it is absent from `PATH`.

| Task | Command |
|---|---|
| Type check | `nsh check`. It is the only static check: there is no linter |
| All tests | `nsh test`, headless |
| One test file | `nsh test src/layout/compose.test.ts`, or add `--filter "lies over"` |
| Tests on a real host | `nsh test --target macos` or `--target web`. It draws, and writes `.nsh/screenshots/` |
| Run the app | `nsh run` (macOS by default) or `nsh run --target web` |
| Bundle, package | `nsh build`; `nsh package --target macos` or `web` |
| Add an NSH module | `nsh add <name>[@<version>] --features <…>`. It writes `nsh.json`'s `dependencies` and `nsh.lock`, and its declarations land in `.nsh/types/`. A module is a dependency, so it has a decision first |
| The app's Rust | In `ext/merit-native`: `cargo test`; it is built by `nsh check`, `nsh test` and `nsh run` (D31) |
| The site | In `landing/`, with `bun`: `bun run dev` (port 4321), `bun run check`, `bun test`, `bun run build`. Read [landing/AGENTS.md](landing/AGENTS.md) first |

A test path is a file. Run from the repository root to discover all tests.

`nsh test` takes every `*.test.ts` and `*.test.tsx` under the repository root, `landing/` included, and has no exclusion. For that reason the site's tests are `*.spec.ts`, which only `bun test` runs.

Give every development session you start its own `--port`, for example `nsh run --target web --port 8799`. Reusing the user's port can stop their app with unsaved changes. `nsh test` starts its own sessions.

Real targets build `nsh-extra` with the Rust toolchain. The web build needs `rustup target add wasm32-unknown-unknown`, `llvm-ar` on `PATH` from rustup's `llvm-tools` component (`$(rustc --print sysroot)/lib/rustlib/aarch64-apple-darwin/bin`), and `cargo install wasm-bindgen-cli --version 0.2.129 --locked`.

## The NSH model

- A component body runs once. Read state through signals inside JSX expressions or `computed`.
- `class=`, `testID=` and `onPress=`. `<If>` and `<Each>` are globals. Key a list on `Each` itself and put text inside `<Text>`.
- QuickJS has no `structuredClone`, so a deep copy goes through JSON.
- Check `.nsh/types/` (such as `nsh/*.d.ts` and `nsh-extra.d.ts`) for the installed declarations before guessing an API.
- `capabilities` in `nsh.json` is default-deny; declare required host permissions (such as `application`, `fs`, `share`, `openUrl`) before calling platform APIs.

## Documents

Read the relevant guide before changing code (tests specify *what*; docs explain *why* and constraints per D12/D23 — see [conventions](docs/modules/conventions.md) for documentation rules):

- [Decisions](docs/DECISION.md) — architectural decisions (`D1`–`D26`). Read the relevant `D<n>` before changing an architectural choice.
- [Conventions](docs/modules/conventions.md) — cross-module rules: style, imports, state, tests and documentation. Read when adding a file, dependency or doc update, or deciding where something belongs.
- [Resume](docs/modules/resume.md) — résumé model, file/storage shapes, save/undo, tabs and settings. See [backup](src/domain/resume.test.ts), [rich text](src/domain/rich.test.ts), [library](src/store/library.test.ts) and [session](src/store/session.test.ts) tests.
- **Layout** — read [measurement](src/layout/measure.ts) for fonts and metrics, [composition](src/layout/compose.ts) for templates and pagination, and [page analysis](src/layout/pageAnalysis.ts) for one-page fitting. See [layout tests](src/layout/compose.test.ts), [page analysis tests](src/layout/pageAnalysis.test.ts) and [D3–D4](docs/DECISION.md#d3--one-layout-for-the-preview-and-paginated-exports).
- [Platform](docs/modules/platform.md) — import, export, the web host and packaging. See [office](src/platform/office.test.ts), [Markdown](src/platform/markdown.test.ts), [PDF](src/platform/pdf.test.ts), [canvas host & PNG export](src/platform/exports.test.ts) and [files](src/platform/files.test.ts) tests.
- [UI & i18n](docs/modules/ui.md) — design system tokens, component-kit rules and message/format conventions. See [i18n](src/i18n/index.test.ts) and [app](src/app.test.tsx) tests.
- [Screens](docs/modules/screens.md) — shell, library and editor. See [app](src/app.test.tsx), [editing](src/editor/edit.test.ts) and [section drag](src/editor/reorder.test.ts) tests.
- [The site](landing/AGENTS.md) — the project under `landing/`: its commands, what is easy to get wrong there, and how its window is compared with the app. Read before changing anything there, and when a change to the app reaches what the window or the template pages show (D24).

## Done when

- Behavior changes have a test that fails without them, and `nsh check` and `nsh test` pass.
- Architectural choices, dependencies, or module boundaries/`Breaks when` changes are recorded in `DECISION.md` or the relevant `docs/modules/*.md`.
- A change to what the app shows (its interface, or how a résumé's page is laid out) is brought into the site's window and pages, or the report says it is left for later (D24).
- Observable behavior (*what*) lives in tests and code comments, not duplicated into docs (D23).
