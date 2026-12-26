// Verifies the landing site's release download URL stays aligned with the Release workflow asset name, and that what
// crawlers read (robots, sitemap, structured data) points at the same address.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { changelogByLocale } from "./changelog";
import { changelogUrl, pageUrl, site, siteMeta, structuredData } from "./site.config";

const read = (name: string) => readFileSync(resolve(import.meta.dir, "../public", name), "utf8");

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

describe("what crawlers read", () => {
  test("the sitemap lists the home and changelog pages in both languages, each with alternates", () => {
    const sitemap = read("sitemap.xml");
    const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);

    expect(urls).toEqual([pageUrl("zh"), pageUrl("en"), changelogUrl("zh"), changelogUrl("en")]);
    for (const url of urls) {
      expect(url.startsWith(site.url)).toBe(true);
    }
    expect(sitemap).toContain(`hreflang="x-default" href="${pageUrl("zh")}"`);
    expect(sitemap).toContain(`hreflang="x-default" href="${changelogUrl("zh")}"`);
    expect(sitemap.match(/<url>/g)).toHaveLength(4);
  });

  test("robots allows the page and names the sitemap at the site's own address", () => {
    const robots = read("robots.txt");
    expect(robots).toContain("User-agent: *");
    expect(robots).not.toMatch(/^Disallow:\s*\/\s*$/m);
    expect(robots).toContain(`Sitemap: ${site.url}/sitemap.xml`);
  });

  test("the structured data describes one free Mac app, in the language of the page", () => {
    for (const locale of ["zh", "en"] as const) {
      const data = structuredData(locale);
      expect(data["@type"]).toBe("SoftwareApplication");
      expect(data.name).toBe("Merit");
      expect(data.url).toBe(pageUrl(locale));
      expect(data.downloadUrl).toBe(site.download.mac);
      expect(data.operatingSystem).toContain("macOS 14");
      expect(data.inLanguage).toBe(siteMeta[locale].htmlLang);
      expect(data.offers).toEqual({ "@type": "Offer", price: "0", priceCurrency: "USD" });
    }
  });
});

describe("changelog data", () => {
  test("keeps versions, ISO dates, and GitHub release links aligned across Chinese and English", () => {
    const zh = changelogByLocale.zh.releases;
    const en = changelogByLocale.en.releases;

    expect(zh.map((r) => r.version)).toEqual(en.map((r) => r.version));
    expect(zh.map((r) => r.date)).toEqual(en.map((r) => r.date));
    for (const release of zh) {
      expect(release.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(release.tagUrl).toBe(`${site.github}/releases/tag/${release.version}`);
      expect(release.groups.length).toBeGreaterThan(0);
    }
    for (let i = 1; i < zh.length; i++) {
      expect(zh[i - 1].date >= zh[i].date).toBe(true);
    }
  });
});
