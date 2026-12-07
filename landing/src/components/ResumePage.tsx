// A résumé's page as wide as its frame is: the window's own drawing of the app's layout (`window/pages.ts` gives what
// it holds). Its frame keeps the page's shape before anything is drawn in it, so nothing moves when the page arrives.
import { useEffect, useRef, useState } from "react";
import { A4 } from "../window/types";

export function ResumePage({ markup, className = "" }: { markup: string | null; className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const measure = () => setWidth(element.clientWidth);
    measure();
    const resizer = new ResizeObserver(measure);
    resizer.observe(element);
    return () => resizer.disconnect();
  }, []);

  const scale = width / A4.width;
  return (
    <div ref={host} className={`mp ${className}`} style={{ aspectRatio: `${A4.width} / ${A4.height}` }} aria-hidden="true">
      {markup && scale > 0 && (
        <div className="paper" style={{ width: A4.width, height: A4.height, transform: `scale(${scale})` }} dangerouslySetInnerHTML={{ __html: markup }} />
      )}
    </div>
  );
}
