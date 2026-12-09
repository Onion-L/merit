# landing

## What this is

The site of Merit: one page, in Simplified Chinese, that shows the app writing a résumé and then says what is worth knowing about it. It is a web project of its own inside the app's repository ([D24](../docs/DECISION.md#d24--the-landing-page-is-a-web-project-of-its-own-under-landing-whose-window-is-a-picture-of-the-app)): TanStack Start on Vite, Tailwind 4, run by `bun`, deployed as a Cloudflare Worker ([D33](../docs/DECISION.md#d33--the-landing-page-is-hosted-on-cloudflare-workers)). The app itself is described in [../AGENTS.md](../AGENTS.md).

The window in the first screen is not the app. It is a drawing of the app's editor, with a port of the app's layout (`src/window/`), brought over by hand and kept true by measuring it against the app: the app's own modules import `nsh`, so they cannot be imported here.

## Commands

Run in `landing/`, with `bun`. The app's `nsh check` and `nsh test` do not check this folder: run its own commands.

| Task | Command |
|---|---|
| Develop | `bun run dev`, at `http://localhost:4321/`. The port is fixed: taken means an error, never another port |
| Check | `bun run check`: `tsc --noEmit`, then `oxlint` |
| All tests | `bun test` |
| Build, serve it | `bun run build`, then `bun run preview -- --port 4322` |
| Deploy | `bun run build`, then `bunx wrangler deploy` (Cloudflare Worker `merit`) |
| Icons | `bun scripts/icons.ts` writes `src/window/icons.ts` from the app's `assets/icons` |
| Share image | With the site being served, `bun scripts/og.mjs <url>` writes `public/og.jpg`: again whenever the first screen's look changes |

## What is easy to get wrong

- Tests are `*.spec.ts` files. `nsh test`, run at the repository root, takes every `*.test.ts` under it, and cannot run these.
- There is one `vite dev` to a checkout. A second needs `bun run dev --port 4323 --bypass-lock`.
- Write as the app does ([conventions](../docs/modules/conventions.md)), and add a dependency only with its decision in [DECISION.md](../docs/DECISION.md) first.

## When the app changes

The window and the template pages do not follow the app by themselves. Bring the change over by hand into `src/window/` (icons by the script above), or say in the report that it is left for later. Then compare the window with the app:

1. From the repository root, `nsh run --target web --port 8797`, and open the app's sample.
2. In the site's console (`bun run dev` only), `window.__merit.seek(window.__merit.duration)` shows the finished résumé, and `seek(t)` the moment `t`, in milliseconds.
3. Set `--k` on `.mw` to `1`. Capture that element and the app's window, 1440×900, at the same device scale, and compare them region by region.

Three things differ by design: the tab reads “Sam Taylor”, as a résumé not yet named takes the person's name (the app's sample is “Sam Taylor — Resume”); the traffic lights, which the app's web target does not draw; and the pointer.

The rest is where it says it is: every sentence a visitor reads is in `src/content.ts`, and the site's address and the download's are in `src/site.config.ts`.
