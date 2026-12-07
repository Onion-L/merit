// The animation's script, without a page: the engine is pure, so any moment can be sought and checked.
import { describe, expect, test } from "bun:test";
import { FIT_SCALE } from "./sizes";
import { standInForThePage } from "./testing";

standInForThePage();
const { meritEngine } = await import("./engine");
const { SAMPLE } = await import("./sample");
import type { Resume } from "./types";

/** The résumé as it is written, without what the animation keeps of each entry's arrival. */
const written = (resume: Resume): Resume => JSON.parse(JSON.stringify(resume, (key: string, value: unknown) => (key.startsWith("_") ? undefined : value))) as Resume;

describe("the window's animation", () => {
  const engine = meritEngine();
  const mark = (name: string): number => engine.marks.find((m) => m.name === name)!.at;

  test("its marks run in time order, each before the end", () => {
    const at = engine.marks.map((m) => m.at);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(at.at(-1)!).toBeLessThan(engine.duration);
  });

  test("seeked to its end, the whole sample is written and saved, the page still in view whole", () => {
    const S = engine.seek(engine.duration);
    expect(written(S.resume)).toEqual({ ...SAMPLE, name: "Sam Taylor" }); // a résumé not yet named takes the person's name
    expect(S.tabTitle).toBe("Sam Taylor");
    expect([S.dirty, S.saving]).toEqual([false, false]);
    expect([S.zoom, S.scale]).toEqual(["fit", FIT_SCALE]);
    expect(S.page?.items.length).toBeGreaterThan(60);
  });

  test("the page stays at the whole-page zoom, from the blank résumé to the end", () => {
    for (let t = 0; t <= engine.duration; t += 100) {
      const S = engine.seek(t);
      expect([S.zoom, S.scale]).toEqual(["fit", FIT_SCALE]);
    }
  });

  test("the tab takes the person's name as it is typed, as a résumé not yet named does", () => {
    const titles: string[] = [];
    for (let t = mark("name"); t < mark("title"); t += 20) {
      const title = engine.seek(t).tabTitle;
      if (titles.at(-1) !== title) titles.push(title);
    }
    expect(titles[0]).toBe("未命名");
    expect(titles.at(-1)).toBe("Sam Taylor");
    for (const title of titles.slice(1)) expect("Sam Taylor".startsWith(title) && !title.endsWith(" ")).toBe(true);
  });

  test("the same moment, sought twice, is the same frame", () => {
    const a = engine.seek(12345), b = engine.seek(12345);
    expect(JSON.stringify(a.resume)).toBe(JSON.stringify(b.resume));
    expect(JSON.stringify(a.sig)).toBe(JSON.stringify(b.sig));
  });
});
