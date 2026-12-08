// Where an export goes on the desktops: the system's save panel, through the
// app's own Rust (D27). It is kept out of `files.ts` on purpose: a unit test
// that reaches that module need not load a native one.
import { SavePanel } from "merit-native";
import type { MadeFile } from "./files";

/** What became of the save dialog: the user cancelled, or the files went to these paths. */
export interface SaveOutcome {
  cancelled: boolean;
  paths: string[];
}

/** Shows the system's save panel for `files`, the first suggesting its name, and writes them where the user chose. */
export async function saveWithPanel(files: readonly MadeFile[], title: string, button: string): Promise<SaveOutcome> {
  const saved = await SavePanel.save(
    title,
    button,
    files.map((file) => ({ name: file.name, bytes: file.bytes })),
  );
  return { cancelled: saved.cancelled, paths: saved.paths };
}

/** The name a path ends in, as the file was saved. */
export function nameOfPath(path: string): string {
  const parts = path.split(/[\\/]/);
  return parts[parts.length - 1] || path;
}
