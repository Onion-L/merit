# Pages and files

## Page fidelity

The preview is the author's proof. Preserve the same A4 pagination, line breaks, reading order and image proportions in every paginated export. A display preference may improve screen contrast without changing the printed result.

- Make layout decisions once for all outputs. Check final measurements with fonts loaded on both hosts. Keep font licenses with the assets and verify redistribution rights before adding a font.
- Keep headings with their content and avoid stranded lines. If an entry is taller than the available page, preserve all its content and a clear reading order.
- Check template changes with short and long résumés, mixed scripts, custom sections, long links, photos and multi-page entries. Compare the [website](../../landing/AGENTS.md) as well.
- Prefer searchable, selectable text. Inspect extracted text as well as appearance when changing fonts or PDF output.

## Import and export

Treat files as untrusted. Bound memory, decompression and parsing work. Reject malformed input safely and explain what the user can do next. A failed import must leave the library and the original file intact.

Preserve the author's words ahead of uncertain formatting or optional images. Keep content recovery independent of optional presentation metadata. Validate links and file names before use.

A document intended for a recipient must exclude hidden content and private working data. A backup must preserve the complete editable résumé. When a format changes, check both directions and distinguish losses inherent to the format from regressions.

## Host and release rules

- Keep native services and browser operations at the platform boundary. Limit access to the user's chosen operation and destination. Treat cancellation as final. Protect unrelated files from naming collisions.
- Restart the development server when testing a web host change. Verify actual downloads, file destinations and cancellation on the relevant hosts.
- Regenerate the [installer background](../../.github/dmg/render-background.mjs) and [macOS icon](../../.github/macos/render-icon.mjs) with Bun when their source artwork changes.
- When changing packaging, check the installed app on supported systems. Verify the icon, installer artwork and window controls with the release SDK. Preserve signing and notarization, and keep existing download links usable.

See [D2–D4, D8, D16, D17 and D31–D32](../DECISION.md) for the trade-offs.
