import { SavePanel } from "merit-native";
import type { MadeFile } from "./files";

export interface SaveOutcome {
  cancelled: boolean;
  paths: string[];
}

export async function saveWithPanel(files: readonly MadeFile[], title: string, button: string): Promise<SaveOutcome> {
  const saved = await SavePanel.save(
    title,
    button,
    files.map((file) => ({ name: file.name, bytes: file.bytes })),
  );
  return { cancelled: saved.cancelled, paths: saved.paths };
}

export function nameOfPath(path: string): string {
  const parts = path.split(/[\\/]/);
  return parts[parts.length - 1] || path;
}
