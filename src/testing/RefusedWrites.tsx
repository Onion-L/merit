import { Clipboard, Storage } from "nsh";
import "./ExitCases";

const setItem = Storage.setItem;

Clipboard.writeText = async () => {
  Clipboard.writeText = async (text) => {
    await Storage.setItem("clipboard", text);
    return "written";
  };
  return "failed";
};

Storage.setItem = async (key, value) => {
  if (key === "merit.library.v1") {
    Storage.setItem = setItem;
    throw new Error("Storage full");
  }
  await setItem(key, value);
};
