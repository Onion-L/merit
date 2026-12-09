// How each part of the page below the first screen opens: a title with a rule under it, and a small note at the rule's far
// end, as a résumé's own sections are set (a heading, a line, and a date at the end of it).
import type { ReactNode } from "react";
import { Reveal } from "./Reveal";

export function SectionHeading({ title, tag, lead }: { title: string; tag: string; lead?: string }) {
  return (
    <Reveal className="mb-12 max-sm:mb-9 md:mb-16">
      <div className="flex items-end justify-between gap-6 border-b border-ink/20 pb-3.5 max-sm:flex-col max-sm:items-start max-sm:gap-2 max-sm:pb-4">
        <h2 className="text-[26px] leading-[1.22] font-semibold tracking-[-0.02em] text-ink-deep max-sm:text-[28px] max-sm:leading-[1.25] md:text-[34px]">{title}</h2>
        <span className="shrink-0 pb-0.5 text-[13px] leading-none font-normal tracking-[0.01em] text-ink-muted max-sm:pb-0">{tag}</span>
      </div>
      {lead && <p className="mt-6 max-w-[660px] text-[16.5px] leading-[1.65] text-ink-soft max-sm:mt-5 max-sm:text-[16px] max-sm:leading-[1.7]">{lead}</p>}
    </Reveal>
  );
}

/** The width every part of the page keeps to, and the room it takes above and below itself. */
export function Section({ children, className = "", id }: { children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={`mx-auto w-full max-w-[1200px] px-6 py-20 md:px-10 md:py-32 ${className}`}>
      {children}
    </section>
  );
}
