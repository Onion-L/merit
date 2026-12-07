// Brings what it holds in once it has scrolled into view: a short rise out of a fade, and no more. What is in view
// already, and anyone whose system asks for less motion, sees it at once.
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

export function Reveal({ children, className = "", delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const host = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState<"yet" | "waiting" | "in">("yet");

  useEffect(() => {
    const element = host.current;
    if (!element || !("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (element.getBoundingClientRect().top < window.innerHeight * 0.94) return; // in view as it is
    setShown("waiting");
    const watching = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShown("in");
          watching.disconnect();
        }
      },
      { rootMargin: "0px 0px -6% 0px" },
    );
    watching.observe(element);
    return () => watching.disconnect();
  }, []);

  return (
    <div ref={host} data-revealed={shown} className={className} style={delay ? { transitionDelay: `${delay}ms` } : undefined}>
      {children}
    </div>
  );
}
