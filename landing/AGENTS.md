# Merit website

Follow the [project rules](../AGENTS.md) and [conventions](../docs/modules/conventions.md). Keep the website independent of the editor runtime. Use fictional examples and keep both languages accurate. Review [D24 and D33](../docs/DECISION.md) before changing the site architecture or hosting.

## Verification

Work in this directory with Bun. Run `bun install --frozen-lockfile` for setup. Use `bun run check`, `bun test` and `bun run build` before finishing. Name site tests `*.spec.ts` so the app's test runner skips them.

Start development with `bun run dev`. For another session, use a free port with `bun run dev --port <port> --bypass-lock`. Preview a build with `bun run preview -- --port <port>`. Deploy only when requested, after checking the build, with `bunx wrangler deploy`.

## Keeping the demo accurate

When the editor or résumé pages change, compare the demo and each affected template with the app. Carry over visible changes or identify any remaining differences in the report.

1. Run the [web app](../AGENTS.md#commands) on its own port and open the sample résumé.
2. Use the [development controls](src/window/mount.ts) to pause on the relevant frame. The [share image script](scripts/og.mjs) shows how to reach the final frame.
3. Capture the unscaled demo and the app at the same window size and device scale. Compare the panels, text wrapping, page breaks and controls. Allow for the unnamed document's tab title, desktop window buttons and demo pointer.

Regenerate icons with `bun run icons` when their sources change. Retain the Lucide ISC attribution with the [icon assets](../assets/icons/). Refresh the share image with `bun scripts/og.mjs <url>` after a visible change to the first screen. Check that the download link still resolves to the intended release when packaging changes.
