// The app's scroll bars: thin overlays in the theme's colors, on every
// platform, instead of each platform's own indicator.
import { Scrollbar } from "nsh/base";

const thumb = "rounded-full bg-muted-foreground opacity-50 transition-opacity duration-200 ease-out group-hover:opacity-80";

/** Gives every scroll view and list of the app its scroll bar. Call once, before the first frame. */
export function installScrollbars() {
  Scrollbar.setTheme({
    mode: "hover",
    motion: { enter: 300, exit: 500 },
    vertical: {
      class: "group absolute inset-y-1.5 right-0.5 w-2.5 items-end py-1",
      thumbClass: `w-1.5 ${thumb}`,
    },
    horizontal: {
      class: "group absolute inset-x-1.5 bottom-0.5 h-2.5 items-end px-1",
      thumbClass: `h-1.5 ${thumb}`,
    },
  });
}
