# Merit

Keep résumé editing local to the device. Users must be able to work offline without an account or a server. Use fictional data in samples, tests and screenshots. Never commit private working documents.

## Before editing

- Read the relevant code, configuration and tests for current behavior. When they disagree with a requirement, investigate the discrepancy.
- **Do not write comments in code.** Use clear names, small functions and descriptive tests. Keep implementation details out of documentation.
- Follow the [conventions](docs/modules/conventions.md). Read the relevant [decisions](docs/DECISION.md) before changing an architectural choice. Record the reason before adding a dependency.
- Read the guide for the area you are changing.

| Area | Guide |
| --- | --- |
| Editing, compatibility and saving | [Résumé and storage](docs/modules/resume.md) |
| Layout, import, export and packaging | [Pages and files](docs/modules/platform.md) |
| Interaction and window management | [Screens](docs/modules/screens.md) |
| Shared controls, appearance and language | [UI and localization](docs/modules/ui.md) |
| Website or app changes visible on the site | [Website](landing/AGENTS.md) |

## Commands

Use [NSH](https://github.com/longbridge/nsh) and Rust. Match the [CI toolchain](.github/workflows/ci.yml). Use `~/.local/bin/nsh` if needed. For Web, install the Rust target `wasm32-unknown-unknown`, put `llvm-ar` from `llvm-tools` on `PATH` and install the matching `wasm-bindgen-cli` with `--locked`.

Run from the repository root unless indicated. **Choose an unused port for each development session.** Reusing a port can stop someone else's app with unsaved changes.

| Task | Command |
| --- | --- |
| Check and test | `nsh check` and `nsh test` |
| Run one test file | `nsh test <file>`, optionally with `--filter <text>` |
| Test host behavior | `nsh test --target macos` and `nsh test --target web` |
| Run | `nsh run --port <port>` or `nsh run --target web --port <port>` |
| Build and package | `nsh build`, then `nsh package --target macos` or `nsh package --target web` |
| Test native changes | `cargo test` in [ext/merit-native](ext/merit-native/) |
| Add an approved module | `nsh add <name> --features <features>` |

## Before finishing

- Cover changed behavior with a test that fails without the change. Run the checks above, including host and native tests where relevant.
- Verify website changes separately. For visible changes to the app or its pages, update the website demo and templates or report what remains.
- Update documentation only when a requirement, rationale or maintenance rule changes. Report any checks you could not run.
