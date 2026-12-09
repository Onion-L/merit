// The first screen's app window on desktop, and the finished A4 page itself on a phone: cropping a desktop workspace
// into a phone would only show empty panels around the paper. The editor loads once its frame is visible.
import { useEffect, useRef, useState } from "react";
import { useLocale } from "../i18n";
import type { WindowMount } from "../window/mount";
import { ResumePage } from "./ResumePage";
import "../window/window.css";

export function AppWindow({ className = "" }: { className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const mounted = useRef<WindowMount | null>(null);
  const { locale } = useLocale();
  const latestLocale = useRef(locale);
  latestLocale.current = locale;
  const [phone, setPhone] = useState(false);
  const [page, setPage] = useState<string | null>(null);

  useEffect(() => {
    const query = matchMedia("(max-width: 639px)");
    const update = () => setPhone(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (phone) return;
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
  }, [phone]);

  useEffect(() => {
    mounted.current?.setLocale(locale);
  }, [locale]);

  useEffect(() => {
    if (!phone) return;
    let alive = true;
    import("../window/pages").then(async (module) => {
      const pages = await module.templatePages(locale);
      if (alive) setPage(pages.classic);
    });
    return () => {
      alive = false;
    };
  }, [phone, locale]);

  if (phone) return <ResumePage markup={page} className={className} />;
  return <div ref={host} className={`merit-window ${className}`} />;
}
