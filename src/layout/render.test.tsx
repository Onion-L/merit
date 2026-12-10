// The preview draws each line whole: the width the flow reserved is not a box that cuts its words.
import { expect, open, test } from "nsh/test";

test("a line of the preview keeps all its words, however narrow the width the flow gave it", async () => {
  const app = await open("../testing/SheetCases.tsx", { width: 700, height: 900 });
  // Only a run that draws has the platform's text layout to ask.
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
  // The item's own width is 40: a box cut to it would be 42 wide, and its words would be missing their end.
  expect(box!.width > 100).toBe(true);
  expect(box!.x).toBe(20);
  app.dispose();
});
