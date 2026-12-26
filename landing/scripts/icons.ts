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
  "export const ICONS: Record<string, string> = {",
  ...icons.map(([name, markup]) => `  ${JSON.stringify(name)}: ${JSON.stringify(markup)},`),
  "};",
  "",
];
writeFileSync(to, lines.join("\n"));
console.log(`wrote ${icons.length} icons to ${to}`);
