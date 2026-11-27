// Screenshots for review: a test run on a platform that draws
// (`nsh test --target web` or `--target macos`) saves them under
// `.nsh/screenshots/`; a headless run draws nothing and skips them.
import type { App } from "nsh/test";

export const screenshots = ".nsh/screenshots";

export async function snapshot(app: App, name: string) {
  try {
    await app.screenshot(`${screenshots}/${name}.png`);
  } catch {
    // headless: nothing is drawn
  }
}
