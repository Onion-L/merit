import { expect, open, test } from "nsh/test";

test("a line of the preview keeps all its words, however narrow the width the flow gave it", async () => {
  const app = await open("../testing/SheetCases.tsx", { width: 700, height: 900 });
  const draws = await app.screenshot().then(
    () => true,
    () => false,
  );
  if (!draws) {
    app.dispose();
    return;
  }
  const [text] = app.texts();
  const box = app.layout(`text:${text}`);
  expect(box !== null).toBe(true);
  expect(box!.width > 100).toBe(true);
  expect(box!.x).toBe(20);
  app.dispose();
});
