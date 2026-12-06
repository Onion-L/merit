// How a file the app has saved is offered on: the system's share sheet, on
// the desktops. `Share` is all the app takes from `nsh-extra`, its one
// module besides NSH's own (D22), and it is kept out of `files.ts` on
// purpose: a unit test that reaches that module cannot be loaded by a real
// host, where only the app's own bundle has the module (L46).
import { platform } from "nsh";
import { Share } from "nsh-extra";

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
