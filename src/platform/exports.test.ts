// The drawing host's font measurement, raster exports, portraits and list indentation.
import { expect, open, test } from "nsh/test";
import { A4 } from "../layout/document";
import { decodePng } from "./png";

interface ExportedPage {
  name: string;
  type: string;
  width: number;
  height: number;
  corner: number[];
}

async function canvasHost() {
  const app = await open("../testing/CanvasCases.tsx", { width: 400, height: 300 });
  expect(app.shows("id:make-png")).toBe(true);
  const draws = await app.screenshot().then(() => true, (error: unknown) => {
    if (String(error).includes("screenshot needs a real platform")) return false;
    throw error;
  });
  return draws ? app : null;
}

test("PNG export writes a white 2× A4 image per page even in dark mode, numbering a multi-page set", async () => {
  const app = await canvasHost();
  if (!app) return;
  await app.setColorScheme("dark");
  await app.press("id:make-png");
  await app.waitUntil(() => app.storage()["png-export-result"] !== undefined, { timeout: 10000 });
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

test("a character none of the app's fonts has is drawn as a picture, and the PDF is still written", async () => {
  const app = await canvasHost();
  if (!app) return;
  await app.press("id:make-pdf-picture");
  await app.waitUntil(() => app.storage()["pdf-picture-result"] !== undefined, { timeout: 10000 });
  const result = JSON.parse(app.storage()["pdf-picture-result"]) as { header?: string; length?: number; error?: string };
  expect(result.error).toBeUndefined();
  expect(result.header).toBe("%PDF-1.7");
  expect(result.length).toBeGreaterThan(1000);
});

test("a portrait redrawn on a real canvas is 320 pixels on its long side", async () => {
  const app = await canvasHost();
  if (!app) return;
  await app.press("id:resize-portrait");
  await app.waitUntil(() => app.texts().some((text) => text.includes("×")), { timeout: 6000 });
  expect(app.texts()).toContain("320×240");
});

test("loading the app font invalidates widths measured with the fallback face", async () => {
  const app = await canvasHost();
  if (!app) return;
  await app.press("id:load-font");
  await app.waitUntil(() => app.storage()["font-result"] !== undefined, { timeout: 10000 });
  const { ready, after, fresh, version, nextVersion } = JSON.parse(app.storage()["font-result"]);
  expect(ready).toBe(true);
  expect(nextVersion).toBe(version + 1);
  expect(Math.abs(after - fresh)).toBeLessThan(0.1);
});

test("the web editor indents the text of a nested point past its parent", async () => {
  const app = await canvasHost();
  if (!app || !app.texts().includes("web")) return;
  await app.setColorScheme("light");
  await app.press("id:show-points");
  await app.waitUntil(() => app.value("id:points")?.includes("MMMMMMMM") === true, { timeout: 5000 });
  const field = app.layout("id:points")!;
  const root = app.layout("id:canvas-cases")!;
  const bottom = (field.y + field.height) / root.height;
  const { width, height, rgba } = decodePng(await app.screenshot(), bottom);
  const scale = width / root.width;
  const lines: { sum: number; count: number }[] = [];
  let blank = true;
  // The repeated text has many more dark pixels per row than a bullet or
  // the field's border. Measure each line's ink horizontally.
  for (let y = Math.ceil((field.y + 3) * height / root.height); y < Math.floor((field.y + field.height - 3) * height / root.height); y++) {
    let sum = 0;
    let count = 0;
    for (let x = Math.ceil((field.x + 4) * scale); x < Math.floor((field.x + Math.min(field.width - 4, 160)) * scale); x++) {
      const at = (y * width + x) * 4;
      if (rgba[at] + rgba[at + 1] + rgba[at + 2] < 360 && rgba[at + 3] > 200) {
        sum += x;
        count++;
      }
    }
    if (count < 12 * scale) {
      blank = true;
    } else if (blank) {
      lines.push({ sum, count });
      blank = false;
    } else {
      lines[lines.length - 1].sum += sum;
      lines[lines.length - 1].count += count;
    }
  }
  expect(lines.length).toBe(2);
  const [parent, child] = lines.map((line) => line.sum / line.count / scale);
  expect(child - parent).toBeGreaterThan(6);
});
