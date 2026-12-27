import { Picker, Storage } from "nsh";
import "../../App";

type Choice = { name: string; type: string; size: number; bytes: string | null };

let index = 0;
async function next(): Promise<Choice> {
  const choices = JSON.parse((await Storage.getItem("file-choices")) ?? "[]");
  return choices[index++];
}

function fileOf(choice: Choice) {
  if (!choice.bytes) throw new Error("Missing file bytes");
  return new File([Uint8Array.from(atob(choice.bytes), (char) => char.charCodeAt(0))], choice.name, { type: choice.type });
}

Picker.pickFiles = async (options) => {
  const choice = await next();
  const { name, type, size } = choice;
  await Storage.setItem("maximum-size", String(options?.maxSize));
  if (options?.maxSize && size > options.maxSize) return [{ name, type, size, status: "tooLarge", file: null }];
  return [{ name, type, size, status: "read", file: fileOf(choice) }];
};

Picker.pickImages = async () => [{ file: fileOf(await next()), size: { width: 1, height: 1 } }];
