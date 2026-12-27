import { host, platform } from "nsh";
import process from "process";
import { mkdir, readdir, writeFile } from "fs/promises";

export interface MadeFile {
  name: string;
  type: string;
  bytes: Uint8Array;
}

export type Delivery = "saved" | "downloaded";

export interface Given {
  how: Delivery;
  path: string | null;
  name: string;
}

export type Destination = "desktop" | "web";

export const defaultDestination = (): Destination => platform.os === "web" ? "web" : "desktop";

export const exportsFolder = (): string | null => {
  const dir = process.dataDir;
  return dir ? `${dir}/Exports` : null;
};

export async function base64(bytes: Uint8Array): Promise<string> {
  let text = "";
  for (let at = 0; at < bytes.length; at += 0x8000) text += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  return btoa(text);
}

const numbered = (name: string, n: number): string => {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? `${name.slice(0, dot)} ${n}${name.slice(dot)}` : `${name} ${n}`;
};

export function uniqueFileName(name: string, taken: readonly string[]): string {
  if (!taken.includes(name)) return name;
  for (let n = 2; ; n++) if (!taken.includes(numbered(name, n))) return numbered(name, n);
}

export function uniqueFileNames(files: readonly MadeFile[], taken: readonly string[]): MadeFile[] {
  if (files.every((file) => !taken.includes(file.name))) return [...files];
  for (let n = 2; ; n++) {
    const next = files.map((file) => ({ ...file, name: numbered(file.name, n) }));
    if (next.every((file) => !taken.includes(file.name))) return next;
  }
}

export async function deliver(files: readonly MadeFile[], destination: Destination): Promise<Given[]> {
  if (destination === "desktop") {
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
