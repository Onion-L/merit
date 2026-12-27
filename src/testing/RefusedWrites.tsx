import { Storage } from "nsh";
import "./ExitCases";

const setItem = Storage.setItem;

Storage.setItem = async (key, value) => {
  if (key === "merit.library.v1") {
    Storage.setItem = setItem;
    throw new Error("Storage full");
  }
  await setItem(key, value);
};
