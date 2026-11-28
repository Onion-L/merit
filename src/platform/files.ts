// How a file the app makes reaches the user: on the desktops it is written
// to the app's Exports folder, and offered from there to save or send on; on
// the web the page offers it to the browser as a download.
import { Share } from "nsh";
import { host } from "nsh";
import { platform } from "nsh";
import process from "process";
import { mkdir, writeFile } from "fs/promises";

/** A file the app made, as bytes. */
export interface MadeFile {
  name: string;
  type: string;
  bytes: Uint8Array;
}

export type Delivery = "saved" | "downloaded";

/** Whether files can be written to a folder here. */
export const canWriteFiles = (): boolean => platform.os !== "web";

/** The folder exports go to, where there is one. */
export const exportsFolder = (): string | null => {
  const dir = process.dataDir;
  return dir ? `${dir}/Exports` : null;
};

export async function base64(bytes: Uint8Array): Promise<string> {
  let text = "";
  const view = new Uint8Array(bytes);
  for (let at = 0; at < view.length; at += 0x8000) text += String.fromCharCode(...view.subarray(at, at + 0x8000));
  return btoa(text);
}

/**
 * Gives the user a file. On the desktops it is saved in the Exports folder
 * and its path returned; on the web the browser downloads it and nothing is
 * returned. Rejects when the file could not be written.
 */
export async function deliver(file: MadeFile): Promise<{ how: Delivery; path: string | null }> {
  if (!canWriteFiles()) {
    await host.call("files.download", { name: file.name, base64: await base64(file.bytes), type: file.type });
    return { how: "downloaded", path: null };
  }
  const folder = exportsFolder();
  if (!folder) throw new Error("The app has no folder to write to.");
  await mkdir(folder, { recursive: true });
  const path = `${folder}/${file.name}`;
  await writeFile(path, file.bytes);
  return { how: "saved", path };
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

/** A name nothing else in the folder has: `name`, `name 2`, ...; asked of the list of names already there. */
export function uniqueFileName(name: string, taken: readonly string[]): string {
  const dot = name.lastIndexOf(".");
  const stem = dot > 0 ? name.slice(0, dot) : name;
  const suffix = dot > 0 ? name.slice(dot) : "";
  if (!taken.includes(name)) return name;
  for (let n = 2; ; n++) {
    if (!taken.includes(`${stem} ${n}${suffix}`)) return `${stem} ${n}${suffix}`;
  }
}
