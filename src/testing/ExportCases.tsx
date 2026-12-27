import { SavePanel } from "merit-native";
import { Storage, host, mount } from "nsh";
import "../ui/fonts";
import { Shell } from "../shell/Shell";
import { startApp } from "../store";
import { installScrollbars } from "../ui/scroll";

const requests: unknown[] = [];

SavePanel.save = async (_title, _button, files) => {
  requests.push(files.map(({ name, bytes }) => ({ name, text: new TextDecoder().decode(bytes) })));
  await Storage.setItem("panel-requests", JSON.stringify(requests));
  if (requests.length === 1) return { cancelled: false, paths: files.map(({ name }) => `/tmp/${name}`) };
  return { cancelled: true, paths: [] };
};

async function start() {
  const scenario = await Storage.getItem("export-case");
  host.call = async <T,>(name: string, request: unknown) => {
    if (name !== "files.download") throw new Error(name);
    requests.push(request);
    await Storage.setItem("download-requests", JSON.stringify(requests));
    if (scenario === "retry" && requests.length === 1) throw new Error("Download failed");
    return true as T;
  };
  installScrollbars();
  await startApp();
  const target = scenario === "retry" ? "web" : scenario === "desktop" ? "desktop" : undefined;
  mount(() => <Shell exportDestination={target} />);
}

void start();
