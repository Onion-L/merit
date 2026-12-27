import { Storage, keymap, platform } from "nsh";
import { Application } from "nsh/desktop";
import { desktopEvents, quitFromWeb } from "../shell/exit";
import "../../App";

if (platform.os === "web") Application.quit = () => void Storage.setItem("browser-quit", "allowed");

const events = desktopEvents(
  {
    quit: () => void Storage.setItem("desktop-quit", "allowed"),
    cancelQuitRequest: () => void Storage.setItem("desktop-quit", "cancelled"),
  },
  {
    hide: () => void Storage.setItem("window-state", "hidden"),
    focus: () => void Storage.setItem("window-state", "focused"),
  },
);

keymap.bind({
  f5: events.closePress,
  f6: events.reopen,
  f7: events.quitRequest,
  f8: () => {
    let allowed = false;
    quitFromWeb({ quit: () => (allowed = true) });
    void Storage.setItem("browser-quit", allowed ? "allowed" : "blocked");
  },
}, { when: "always", overFocused: true });
