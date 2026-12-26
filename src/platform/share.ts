import { platform } from "nsh";
import { Share } from "nsh-extra";

export const canShare = (): boolean => platform.os !== "web";

export async function offer(paths: string[], title: string): Promise<"shared" | "dismissed" | "unavailable"> {
  if (!canShare() || paths.length === 0) return "unavailable";
  try {
    const result = await Share.show({ files: paths, title });
    return result.action === "shared" ? "shared" : "dismissed";
  } catch {
    return "unavailable";
  }
}
