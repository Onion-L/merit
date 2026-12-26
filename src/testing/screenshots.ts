import type { App } from "nsh/test";

export const screenshots = ".nsh/screenshots";

export async function snapshot(app: App, name: string) {
  try {
    await app.screenshot(`${screenshots}/${name}.png`);
  } catch {
  }
}
