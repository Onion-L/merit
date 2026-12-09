// Verifies the landing site's release download URL stays aligned with the Release workflow asset name.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { site, siteMeta } from "./site.config";

describe("site download config", () => {
  test("uses the production domain and points directly to the fixed universal DMG asset in the latest GitHub Release", () => {
    const workflow = readFileSync(resolve(import.meta.dir, "../../.github/workflows/release.yml"), "utf8");
    const match = workflow.match(/LATEST_DMG:\s*(\S+)/);
    expect(site.url).toBe("https://merit.onionl.dev");
    expect(match?.[1]).toBe("Merit-macos-universal.dmg");
    expect(site.download.mac).toBe(`${site.github}/releases/latest/download/${match?.[1]}`);
  });

  test("states the packaged app's minimum macOS version and universal target", () => {
    expect(siteMeta.zh.requirement).toContain("macOS 14");
    expect(siteMeta.en.requirement).toContain("macOS 14");
    expect(siteMeta.en.requirement).toContain("Universal");
  });
});
