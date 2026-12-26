# Conventions

## Code and documentation

Code, configuration and tests are the source of truth for the current implementation. Read them before making assumptions. Verify uncertain behavior by running the relevant tests.

Do not write comments in source, tests, scripts or configuration. This includes file headers, documentation comments, inline explanations and disabled code. If the intent is unclear, improve the names, simplify the control flow or give the behavior a focused test. Keep generated files with their build tools. Preserve third-party license notices.

Documentation records user needs, reasons for decisions and rules for future changes. Give each rule one home and link to it from elsewhere. Never duplicate implementation facts in prose. Link to the source for signatures, fields, constants, versions, call sequences and test cases.

Before editing a guide, ask whether a refactor that preserves every requirement would make the text stale. If so, remove the implementation detail. Update a rule in the same change that revises it. Keep the history of superseded choices in the [decision log](../DECISION.md).

## Writing code

- Match the surrounding style. Keep unrelated formatting out of the diff. Use double quotes, semicolons, two-space indentation and trailing commas in multiline literals and imports.
- Use relative, extensionless local imports. Put external imports first and separate type imports from values.
- Keep npm dependencies out of the editor. Check installed NSH declarations in `.nsh/types/` before using an API. Request only the host permissions the feature needs.
- Keep mutable state private. Read signals in reactive expressions, derive dependent values and give repeated items stable identities.
- Remove unused exports, icons and translations with their last caller. Make failures visible to the user and keep personal data out of logs.

## Testing

- Name tests after the user-visible guarantee or invariant. Place them beside the code they exercise. Use `*.test.ts` or `*.test.tsx` for the app and [the website convention](../../landing/AGENTS.md) for the site.
- Choose the lowest level that can demonstrate the behavior. Use a running app when the interaction or host matters. Observe the running instance through its test handle.
- Wait for the outcome. A save check should verify both durable data and the status the user sees.
- Use small, synthetic fixtures that isolate one format or layout problem. Keep real documents out of the repository.
- Check platform differences on both hosts. Probe required capabilities and compare with a foreground run when investigating focus problems.
