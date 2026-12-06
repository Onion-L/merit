// PNG export needs a drawing host. The fixture runs makeExport in that host
// and reads the resulting images back before reporting their properties.
import { expect, open, test } from "nsh/test";
import { A4 } from "../layout/document";

interface ExportedPage {
  name: string;
  type: string;
  width: number;
  height: number;
  corner: number[];
}

test("PNG export writes a white 2× A4 image per page, numbering a multi-page set", async () => {
  const app = await open("../testing/PngExport.tsx", { width: 400, height: 300 });
  expect(app.shows("id:make-png")).toBe(true);
  const draws = await app.screenshot().then(() => true, (error: unknown) => {
    if (String(error).includes("screenshot needs a real platform")) return false;
    throw error;
  });
  if (!draws) return;
  await app.press("id:make-png");
  await app.waitUntil(() => !app.texts().includes("Ready"), { timeout: 10000 });
  expect(app.texts()).toContain("Done");
  const { single, multiple } = JSON.parse(app.storage()["png-export-result"]) as { single: ExportedPage[]; multiple: ExportedPage[] };
  expect(single.map((page) => page.name)).toEqual(["PNG fixture.png"]);
  expect(multiple.map((page) => page.name)).toEqual(["PNG fixture-1.png", "PNG fixture-2.png"]);
  for (const page of [...single, ...multiple]) {
    expect(page.type).toBe("image/png");
    expect(Math.abs(page.width - A4.width * 2)).toBeLessThanOrEqual(2);
    expect(Math.abs(page.height - A4.height * 2)).toBeLessThanOrEqual(2);
    expect(page.corner).toEqual([255, 255, 255, 255]);
  }
});
