# Contributing to Merit

You can report a bug, suggest a feature or send a pull request in English or Simplified Chinese. Please follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Reporting a problem

Search [existing issues](https://github.com/Onion-L/merit/issues) first. For a new report, [choose a template](https://github.com/Onion-L/merit/issues/new/choose). For a possible vulnerability, follow the [security policy](SECURITY.md).

Use Merit's sample résumé or fictional data. If a document triggers an import or layout bug, try to reproduce it with just the affected paragraph, image or list. Keep real résumés, photos and backups out of issues, screenshots and commits.

## Running the app

Use [NSH](https://github.com/longbridge/nsh) 0.8.1 and the Rust toolchain. See the [setup notes](AGENTS.md#commands) for web prerequisites. From the repository root, run the following checks and launch the target you need.

```sh
nsh check
nsh test
nsh run --port 8798                 # macOS
nsh run --target web --port 8799    # Web
```

Pick an unused port for each session. Reusing a port can stop another session with unsaved changes.

## Preparing a pull request

- Keep the editor local-first. Résumé data stays on the device. Record new dependencies and architectural decisions in the [decision log](docs/DECISION.md).
- Follow the [project conventions](docs/modules/conventions.md). For a behavior change, add a test that fails without the change. Run `nsh check` and `nsh test` from the root.
- For host-specific behavior, run `nsh test --target macos` and `nsh test --target web`. For changes to `ext/merit-native`, run `cargo test` in that directory.
- For visible changes, check the [landing page guide](landing/AGENTS.md). Update the matching window or template pages, or explain what remains in the PR. In `landing/`, use `bun install --frozen-lockfile`, `bun run check`, `bun test` and `bun run build`.

Describe the problem, link any related issue and tell reviewers how you verified the change. Mention any checks you couldn't run.
