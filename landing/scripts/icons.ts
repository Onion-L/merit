// Writes `src/window/icons.ts` from the app's own icons: the inside of each SVG in
// `assets/icons`, by name, so the window draws the same icons the app does.
//
//     bun scripts/icons.ts
//
// Run it when an icon the window draws changes, or when it starts drawing another.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const from = join(here, "..", "..", "assets", "icons");
const to = join(here, "..", "src", "window", "icons.ts");

const icons = readdirSync(from)
  .filter((file) => file.endsWith(".svg"))
  .sort()
  .map((file) => {
    const inside = readFileSync(join(from, file), "utf8").match(/<svg[^>]*>([\s\S]*)<\/svg>/);
    if (!inside) throw new Error(`${file} has no <svg>`);
    return [file.replace(/\.svg$/, ""), inside[1]!.trim().replace(/\s+/g, " ")] as const;
  });

const lines = [
  "/* Lucide icons (ISC), the app's own assets/icons: each icon's inner markup; the <svg> wrapper is added with the size.",
  "   Written by scripts/icons.ts from those files: do not edit by hand. */",
  "export const ICONS: Record<string, string> = {",
  ...icons.map(([name, markup]) => `  ${JSON.stringify(name)}: ${JSON.stringify(markup)},`),
  "};",
  "",
];
writeFileSync(to, lines.join("\n"));
console.log(`wrote ${icons.length} icons to ${to}`);
