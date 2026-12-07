// What the app does, from a file coming in to one going out: a table of six, each with one of the app's own icons.
import { getContent } from "../content";
import { useLocale } from "../i18n";
import { Icon } from "./Icon";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./Section";

export function Features() {
  const { locale } = useLocale();
  const { title, tag, lead, list } = getContent(locale).features;
  return (
    <section className="bg-mist">
      <div className="mx-auto w-full max-w-[1200px] px-6 py-20 md:px-10 md:py-32">
        <SectionHeading title={title} tag={tag} lead={lead} />
        <Reveal>
          <ul className="grid gap-px overflow-hidden rounded-2xl border border-ink/10 bg-ink/10 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((feature) => (
              <li key={feature.icon} className="bg-white p-7 md:p-8">
                <Icon name={feature.icon} size={20} className="text-ink" />
                <h3 className="mt-5 text-[17px] leading-[1.35] font-semibold tracking-[-0.01em] text-ink-deep">{feature.title}</h3>
                <p className="mt-2 text-[15px] leading-[1.65] text-ink-soft">{feature.text}</p>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}
