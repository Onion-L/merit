// How a file the app makes reaches the user: on the desktops it is written
// to the app's Exports folder, and offered from there to save or send on; on
// the web the page offers it to the browser as a download.
import { Share, host, platform } from "nsh";
import process from "process";
import { mkdir, readdir, writeFile } from "fs/promises";

/** A file the app made, as bytes. */
export interface MadeFile {
  name: string;
  type: string;
  bytes: Uint8Array;
}

export type Delivery = "saved" | "downloaded";

/** What became of a file given to the user: how it went, where, and as what name. */
export interface Given {
  how: Delivery;
  path: string | null;
  name: string;
}

/** Whether files can be written to a folder here. */
export const canWriteFiles = (): boolean => platform.os !== "web";

/** The folder exports go to, where there is one. */
export const exportsFolder = (): string | null => {
  const dir = process.dataDir;
  return dir ? `${dir}/Exports` : null;
};

/** A file's bytes as Base64, for the page that hands them to the browser. */
export async function base64(bytes: Uint8Array): Promise<string> {
  let text = "";
  for (let at = 0; at < bytes.length; at += 0x8000) text += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  return btoa(text);
}

/** `name` with `n` after its stem: `Report 2.pdf`. */
const numbered = (name: string, n: number): string => {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? `${name.slice(0, dot)} ${n}${name.slice(dot)}` : `${name} ${n}`;
};

/** A name nothing else in `taken` has: `name`, else `name 2`, `name 3`, and so on. */
export function uniqueFileName(name: string, taken: readonly string[]): string {
  if (!taken.includes(name)) return name;
  for (let n = 2; ; n++) if (!taken.includes(numbered(name, n))) return numbered(name, n);
}

/**
 * The same files under names nothing in `taken` has, numbered together: a
 * set keeps its step (`Resume 2-1.png` and `Resume 2-2.png`), as pages
 * exported side by side are named apart from the pages before them.
 */
export function uniqueFileNames(files: readonly MadeFile[], taken: readonly string[]): MadeFile[] {
  if (files.every((file) => !taken.includes(file.name))) return [...files];
  for (let n = 2; ; n++) {
    const next = files.map((file) => ({ ...file, name: numbered(file.name, n) }));
    if (next.every((file) => !taken.includes(file.name))) return next;
  }
}

/**
 * Gives the user a set of files. On the desktops each is saved in the Exports
 * folder, under a name nothing there already has: nothing is written over an
 * earlier export. On the web the browser downloads them. Rejects when a file
 * could not be written.
 */
export async function deliver(files: readonly MadeFile[]): Promise<Given[]> {
  if (canWriteFiles()) {
    const folder = exportsFolder();
    if (!folder) throw new Error("The app has no folder to write to.");
    await mkdir(folder, { recursive: true });
    const named = uniqueFileNames(files, await readdir(folder).catch(() => [] as string[]));
    const given: Given[] = [];
    for (const file of named) {
      const path = `${folder}/${file.name}`;
      await writeFile(path, file.bytes);
      given.push({ how: "saved", path, name: file.name });
    }
    return given;
  }
  const given: Given[] = [];
  for (const file of files) {
    await host.call("files.download", { name: file.name, base64: await base64(file.bytes), type: file.type });
    given.push({ how: "downloaded", path: null, name: file.name });
  }
  return given;
}

/** Whether a saved file can be offered to save elsewhere or send on: the system's share sheet, on the desktops. */
export const canShare = (): boolean => platform.os !== "web";

/** Offers saved files to the user: AirDrop, Mail, another folder... */
export async function offer(paths: string[], title: string): Promise<"shared" | "dismissed" | "unavailable"> {
  if (!canShare() || paths.length === 0) return "unavailable";
  try {
    const result = await Share.show({ files: paths, title });
    return result.action === "shared" ? "shared" : "dismissed";
  } catch {
    return "unavailable";
  }
}
