// The app's nine templates, laid out by the app's own layout: a template chosen from the small pages, an accent to see it
// by. Nothing is drawn until the app's font is there to measure with; the frames keep their shape until then.
import { useEffect, useRef, useState } from "react";
import { getContent } from "../content";
import { useLocale } from "../i18n";
import { ACCENTS, TEMPLATE_IDS, TEMPLATE_NAMES } from "../window/templates";
import type { TemplateId } from "../window/types";
import { Reveal } from "./Reveal";
import { ResumePage } from "./ResumePage";
import { Section, SectionHeading } from "./Section";

type Pages = typeof import("../window/pages");

export function Templates() {
  const { locale } = useLocale();
  const { templates: t } = getContent(locale);
  const templateNames = TEMPLATE_NAMES[locale];
  const pages = useRef<Pages | null>(null);
  const [ready, setReady] = useState(false);
  const [sampleLang, setSampleLang] = useState<"zh" | "en">(locale);
  const [thumbs, setThumbs] = useState<Record<TemplateId, string> | null>(null);
  const [choice, setChoice] = useState<TemplateId>("classic");
  /** The accent the page is shown with: a template's own until another is picked. */
  const [accent, setAccent] = useState<string | null>(null);
  const [page, setPage] = useState<string | null>(null);

  useEffect(() => {
    setSampleLang(locale);
  }, [locale]);

  useEffect(() => {
    let alive = true;
    import("../window/pages")
      .then(async (module) => {
        const all = await module.templatePages(locale);
        if (!alive) return; // the page went while the font was on its way
        pages.current = module;
        setThumbs(all);
        setReady(true);
      })
      .catch(() => setReady(true)); // a page that cannot measure shows the frames, empty
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!ready || !pages.current) return;
    const nextThumbs = {} as Record<TemplateId, string>;
    for (const id of TEMPLATE_IDS) nextThumbs[id] = pages.current.resumePage(pages.current.sampleIn(id, undefined, sampleLang));
    setThumbs(nextThumbs);
  }, [ready, sampleLang]);

  useEffect(() => {
    if (!ready || !pages.current) return;
    setAccent((held) => held ?? pages.current!.sampleIn(choice, undefined, sampleLang).style.accent);
    setPage(pages.current.resumePage(pages.current.sampleIn(choice, accent ?? undefined, sampleLang)));
  }, [ready, choice, accent, sampleLang]);

  const pick = (id: TemplateId) => {
    setChoice(id);
    setAccent(pages.current?.sampleIn(id, undefined, sampleLang).style.accent ?? null); // a template comes with its own accent
  };
  const chosen = (hex: string): boolean => accent?.toLowerCase() === hex.toLowerCase();

  return (
    <Section id="templates">
      <SectionHeading title={t.title} tag={t.tag} lead={t.lead} />
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-14">
        <Reveal className="order-2 lg:order-1 lg:col-span-6">
          <div className="mx-auto w-full max-w-[500px]">
            <div key={`${choice}:${accent ?? ""}:${sampleLang}`} className="page-in rounded-[3px] shadow-sheet">
              <ResumePage markup={page} />
            </div>
            <p className="mt-5 text-[14.5px] leading-[1.6] text-ink-soft">
              <span className="font-semibold text-ink-deep">{templateNames[choice]}</span>
              <span className="mx-2 text-ink-muted">·</span>
              {t.lines[choice]}
            </p>
          </div>
        </Reveal>
        <Reveal className="order-1 lg:order-2 lg:col-span-6" delay={80}>
          <div className="mx-auto mb-6 flex max-w-[560px] items-center justify-between lg:mx-0 lg:max-w-none">
            <span className="text-[13px] font-medium text-ink-muted">{t.sampleLabel}</span>
            <div role="group" aria-label={t.sampleLabel} className="inline-flex items-center rounded-full bg-mist p-1 text-[12.5px]">
              {(["zh", "en"] as const).map((lang) => {
                const active = sampleLang === lang;
                const label = lang === "zh" ? t.sampleZh : t.sampleEn;
                return (
                  <button
                    key={lang}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSampleLang(lang)}
                    className={`cursor-pointer rounded-full px-3 py-1 leading-none transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2554b8] ${
                      active ? "bg-white font-medium text-ink-deep shadow-xs" : "text-ink-muted hover:text-ink-soft"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
          <div role="group" aria-label={t.pick} className="mx-auto grid max-w-[560px] grid-cols-3 gap-x-3 gap-y-7 sm:gap-x-6 lg:mx-0 lg:max-w-none lg:gap-y-8">
            {TEMPLATE_IDS.map((id) => {
              const on = choice === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => pick(id)}
                  className="group flex cursor-pointer flex-col items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2554b8]"
                >
                  <span
                    className={`block rounded-[9px] p-[5px] transition-shadow duration-200 ease-(--ease-out-soft) ${
                      on
                        ? "shadow-[0_0_0_2px_var(--color-ink),0_8px_24px_-6px_rgb(18_38_74/0.35)]"
                        : "shadow-[0_0_0_1px_rgb(19_34_59/0.12),0_4px_14px_-4px_rgb(18_38_74/0.22)] group-hover:shadow-[0_0_0_1px_rgb(19_34_59/0.35),0_8px_24px_-6px_rgb(18_38_74/0.3)] group-focus-visible:shadow-[0_0_0_2px_var(--color-ink)]"
                    }`}
                  >
                    <ResumePage markup={thumbs?.[id] ?? null} className="w-[86px] sm:w-[104px]" />
                  </span>
                  <span className={`text-[13.5px] leading-none transition-colors duration-150 ${on ? "font-medium text-ink-deep" : "text-ink-muted group-hover:text-ink-soft"}`}>
                    {templateNames[id]}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-10 flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-ink/10 pt-7">
            <span className="text-[13.5px] font-medium text-ink-soft">{t.accent}</span>
            <div role="group" aria-label={t.accent} className="flex flex-wrap items-center gap-[11px]">
              {ACCENTS.map(([id, hex]) => (
                <button
                  key={id}
                  type="button"
                  title={`#${hex.slice(1).toUpperCase()}`}
                  aria-label={`#${hex.slice(1).toUpperCase()}`}
                  aria-pressed={chosen(hex)}
                  onClick={() => setAccent(hex)}
                  className={`size-5 cursor-pointer rounded-full transition-shadow duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2554b8] ${
                    chosen(hex) ? "shadow-[0_0_0_2px_var(--color-white),0_0_0_3.5px_var(--color-ink)]" : "shadow-[0_0_0_1px_rgb(19_34_59/0.12)] hover:shadow-[0_0_0_1px_rgb(19_34_59/0.12),0_0_0_3px_rgb(19_34_59/0.12)]"
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
            <span className="text-[13px] text-ink-muted">{t.accentNote}</span>
          </div>
        </Reveal>
      </div>
    </Section>
  );
}
