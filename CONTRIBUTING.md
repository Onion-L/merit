# Contributing to Merit

You can report a bug, suggest a feature or send a pull request in English or Simplified Chinese. Please follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Reporting a problem

Search [existing issues](https://github.com/Onion-L/merit/issues) first. For a new report, [choose a template](https://github.com/Onion-L/merit/issues/new/choose). For a possible vulnerability, follow the [security policy](SECURITY.md).

Use Merit's sample résumé or fictional data. If a document triggers an import or layout bug, try to reproduce it with just the affected paragraph, image or list. Keep real résumés, photos and backups out of issues, screenshots and commits.

## Preparing a pull request

- Follow the [project guide](AGENTS.md) for setup, checks and host testing. See the [website guide](landing/AGENTS.md) for changes to the site or to what the demo shows.
- Keep résumé editing offline. Explain the need for any new dependency or architectural choice in the [decision log](docs/DECISION.md).
- Follow the [conventions](docs/modules/conventions.md). Express intent through names and tests. Do not add code comments. Update documentation only for changes in requirements, decisions or maintenance rules.
- Include a test that would fail without a behavior change. Describe the user problem, link related issues and report verification results, including any checks or website updates still outstanding.
