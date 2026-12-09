// Three things worth knowing before anything else, said once, in a line each: the first screen has shown the rest.
import { getContent } from "../content";
import { useLocale } from "../i18n";
import { Reveal } from "./Reveal";
import { Section } from "./Section";

export function Pillars() {
  const { locale } = useLocale();
  const content = getContent(locale);

  return (
    <Section className="pt-14 pb-6 max-sm:px-5 max-sm:pt-12 max-sm:pb-4 md:pt-20 md:pb-8">
      <ul className="grid gap-10 border-t border-ink/20 pt-10 max-sm:gap-8 max-sm:pt-8 lg:grid-cols-3 lg:gap-0 lg:pt-12">
        {content.pillars.map((pillar, i) => (
          <li key={i} className={`${i > 0 ? "lg:border-l lg:border-ink/10 lg:pl-10" : ""} ${i < 2 ? "lg:pr-10" : ""}`}>
            <Reveal delay={i * 90}>
              <h3 className="text-[19px] leading-[1.3] font-semibold tracking-[-0.01em] text-ink-deep">{pillar.title}</h3>
              <p className="mt-3 text-[15.5px] leading-[1.65] text-ink-soft">{pillar.text}</p>
            </Reveal>
          </li>
        ))}
      </ul>
    </Section>
  );
}
