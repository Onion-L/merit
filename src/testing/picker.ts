import { open } from "nsh/test";
import type { PickFile } from "nsh/test";
import { base64 } from "../platform/files";

type FileChoice = PickFile | { name: string; type: string; size: number };

export async function withFiles(files: FileChoice[], storage: Record<string, string> = {}) {
  const choices = await Promise.all(files.map(async (file) => "size" in file
    ? { ...file, bytes: null }
    : { name: file.name, type: file.type, size: file.data.length, bytes: await base64(file.data) }
  ));
  const app = await open("./testing/PickerCases.tsx", {
    platform: "macos",
    width: 1440,
    height: 900,
    storage: {
      "merit.settings.v1": JSON.stringify({ language: "zh", autoSave: true }),
      ...storage,
      "file-choices": JSON.stringify(choices),
    },
  });
  await app.waitUntil(() => app.shows("id:app-header") && app.storage()["merit.library.v1"] !== undefined, { timeout: 10000 });
  return app;
}
