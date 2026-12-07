// The app's window in the first screen. Its frame is here from the first paint, the right shape; the editor is drawn
// in it once the page can measure text, and then plays. The drawing is a module of its own, loaded with the rest of
// the page's script only when a frame is to be drawn: it is most of the page's code, and nothing waits for it.
import { useEffect, useRef } from "react";
import { useLocale } from "../i18n";
import type { WindowMount } from "../window/mount";
import "../window/window.css";

export function AppWindow({ className = "" }: { className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const mounted = useRef<WindowMount | null>(null);
  const { locale } = useLocale();
  const latestLocale = useRef(locale);
  latestLocale.current = locale;

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let left = false;
    import("../window/mount").then(({ mountWindow }) => {
      if (left) return; // the host went while the module was loading
      mounted.current = mountWindow(element, latestLocale.current);
    });
    return () => {
      left = true;
      mounted.current?.destroy();
      mounted.current = null;
    };
  }, []);

  useEffect(() => {
    mounted.current?.setLocale(locale);
  }, [locale]);

  return <div ref={host} className={`merit-window ${className}`} />;
}
