import { expect, open, test } from "nsh/test";
import { templateIds } from "../domain/resume";

test("the templates come out as pages", async () => {
  const app = await open("./gallery.tsx", { width: 1900, height: 1300, platform: "macos" });
  // the gallery lays out once the fonts are all there
  await app.waitUntil(() => app.texts().some((text) => text.startsWith("classic: ")), { timeout: 6000 });
  for (const template of templateIds) {
    expect(app.texts().some((text) => text.startsWith(`${template}: `))).toBe(true);
  }
  for (const [name, scheme] of [
    ["light", "light"],
    ["dark", "dark"],
  ] as const) {
    await app.setColorScheme(scheme);
    try {
      await app.screenshot(`.nsh/screenshots/gallery-${name}.png`);
    } catch {
      // a headless run draws nothing
    }
  }
});
