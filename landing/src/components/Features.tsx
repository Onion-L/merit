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
      <div className="mx-auto w-full max-w-[1200px] px-6 py-20 max-sm:px-5 max-sm:py-16 md:px-10 md:py-32">
        <SectionHeading title={title} tag={tag} lead={lead} />
        <Reveal>
          <ul className="grid gap-px overflow-hidden rounded-2xl border border-ink/10 bg-ink/10 max-sm:gap-0 max-sm:overflow-visible max-sm:rounded-none max-sm:border-0 max-sm:border-t max-sm:bg-transparent sm:grid-cols-2 lg:grid-cols-3">
            {list.map((feature) => (
              <li key={feature.icon} className="bg-white p-7 max-sm:grid max-sm:grid-cols-[24px_1fr] max-sm:gap-x-4 max-sm:border-b max-sm:border-ink/10 max-sm:bg-transparent max-sm:px-0 max-sm:py-6 md:p-8">
                <Icon name={feature.icon} size={20} className="text-ink max-sm:col-start-1 max-sm:row-span-2 max-sm:mt-0.5" />
                <h3 className="mt-5 text-[17px] leading-[1.35] font-semibold tracking-[-0.01em] text-ink-deep max-sm:col-start-2 max-sm:mt-0">{feature.title}</h3>
                <p className="mt-2 text-[15px] leading-[1.65] text-ink-soft max-sm:col-start-2 max-sm:leading-[1.7]">{feature.text}</p>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}
