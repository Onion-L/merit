// The app's window in the first screen. Its frame is here from the first paint, the right shape; the editor is drawn
// in it once the page can measure text, and then plays. The drawing is a module of its own, loaded with the rest of
// the page's script only when a frame is to be drawn: it is most of the page's code, and nothing waits for it.
import { useEffect, useRef } from "react";
import "../window/window.css";

export function AppWindow({ className = "" }: { className?: string }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let stop: (() => void) | undefined;
    let left = false;
    import("../window/mount").then(({ mountWindow }) => {
      if (left) return; // the host went while the module was loading
      stop = mountWindow(element);
    });
    return () => {
      left = true;
      stop?.();
    };
  }, []);

  return <div ref={host} className={`merit-window ${className}`} />;
}
