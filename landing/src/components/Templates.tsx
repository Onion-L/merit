import { useEffect, useRef, useState } from "react";
import { getContent } from "../content";
import { useLocale } from "../i18n";
import { ACCENTS, TEMPLATE_IDS, TEMPLATE_NAMES } from "../window/templates";
import type { TemplateId } from "../window/types";
import { ResumePage } from "./ResumePage";
import { Section } from "./Section";

type Pages = typeof import("../window/pages");
type PageSet = Record<TemplateId, string>;

export function Templates() {
  const { locale } = useLocale();
  const { templates: t } = getContent(locale);
  const templateNames = TEMPLATE_NAMES[locale];
  const pages = useRef<Pages | null>(null);
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const [pinned, setPinned] = useState(false);
  const [ready, setReady] = useState(false);
  const [sampleLang, setSampleLang] = useState<"zh" | "en">(locale);
  const [position, setPosition] = useState(0);
  const currentPosition = useRef(position);
  currentPosition.current = position;
  const [accent, setAccent] = useState<string | null>(null);
  const [defaultAccents, setDefaultAccents] = useState<Record<TemplateId, string> | null>(null);
  const [pageSet, setPageSet] = useState<PageSet | null>(null);

  useEffect(() => {
    setSampleLang(locale);
  }, [locale]);

  useEffect(() => {
    let alive = true;
    import("../window/pages")
      .then((module) => {
        if (!alive) return;
        pages.current = module;
        setReady(true);
      })
      .catch(() => setReady(true));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!ready || !pages.current) return;
    const nextPages = {} as PageSet;
    const nextAccents = {} as Record<TemplateId, string>;
    for (const id of TEMPLATE_IDS) {
      nextPages[id] = pages.current.resumePage(pages.current.sampleIn(id, accent ?? undefined, sampleLang));
      nextAccents[id] = pages.current.sampleIn(id, undefined, sampleLang).style.accent;
    }
    setPageSet(nextPages);
    setDefaultAccents(nextAccents);
  }, [ready, sampleLang, accent]);

  useEffect(() => {
    const element = track.current;
    const frameElement = stage.current;
    if (!element || !frameElement) return;
    const desktop = matchMedia("(min-width: 1024px) and (prefers-reduced-motion: no-preference)");
    let frame = 0;
    const update = () => {
      frame = 0;
      const fits = desktop.matches && frameElement.offsetHeight <= window.innerHeight;
      setPinned(fits);
      if (!fits) {
        const settled = Math.round(currentPosition.current);
        if (settled !== currentPosition.current) {
          currentPosition.current = settled;
          setPosition(settled);
        }
        return;
      }
      const rect = element.getBoundingClientRect();
      const distance = rect.height - frameElement.offsetHeight;
      if (distance <= 0) return;
      const progress = Math.min(1, Math.max(0, -rect.top / distance));
      const next = progress * (TEMPLATE_IDS.length - 1);
      if (Math.abs(next - currentPosition.current) < 0.0001) return;
      currentPosition.current = next;
      setPosition(next);
    };
    const requestUpdate = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const observer = new ResizeObserver(requestUpdate);
    observer.observe(frameElement);
    update();
    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate);
    desktop.addEventListener("change", requestUpdate);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", requestUpdate);
      window.removeEventListener("resize", requestUpdate);
      desktop.removeEventListener("change", requestUpdate);
    };
  }, []);

  const showPreview = () => {
    if (pinned || !matchMedia("(max-width: 1023px)").matches) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() => preview.current?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "nearest" }));
  };
  const pick = (index: number) => {
    currentPosition.current = index;
    setPosition(index);
    if (!pinned) {
      showPreview();
      return;
    }
    const element = track.current;
    const frameElement = stage.current;
    if (!element || !frameElement) return;
    const rect = element.getBoundingClientRect();
    const distance = rect.height - frameElement.offsetHeight;
    window.scrollTo({ top: window.scrollY + rect.top + (index / (TEMPLATE_IDS.length - 1)) * distance, behavior: "auto" });
  };
  const choiceIndex = Math.round(position);
  const baseIndex = Math.floor(position);
  const nextIndex = Math.min(baseIndex + 1, TEMPLATE_IDS.length - 1);
  const choice = TEMPLATE_IDS[choiceIndex]!;
  const base = TEMPLATE_IDS[baseIndex]!;
  const next = TEMPLATE_IDS[nextIndex]!;
  const blend = position - baseIndex;
  const wipe = 100 - blend * 100;
  const activeAccent = accent ?? defaultAccents?.[choice];

  return (
    <Section id="templates" className="py-0 md:py-0">
      <h2 className="sr-only">{t.pick}</h2>
      <div ref={track} className="template-scroll-track relative" style={{ height: pinned ? `${100 + (TEMPLATE_IDS.length - 1) * 80}svh` : "auto" }}>
        <div ref={stage} className={`template-scroll-stage flex min-h-svh items-center justify-center py-4 max-lg:flex-col max-lg:gap-3 ${pinned ? "sticky top-0" : "relative"}`}>
          <div role="group" aria-label={t.sampleLabel} className="template-language z-3 inline-flex items-center rounded-full bg-mist p-1 text-[12.5px] lg:absolute lg:top-4 lg:right-0">
            {(["zh", "en"] as const).map((lang) => {
              const active = sampleLang === lang;
              const label = lang === "zh" ? t.sampleZh : t.sampleEn;
              return (
                <button
                  key={lang}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setSampleLang(lang);
                    showPreview();
                  }}
                  className={`cursor-pointer rounded-full px-3 py-1 leading-none transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2554b8] max-lg:min-h-10 max-lg:px-4 ${
                    active ? "bg-white font-medium text-ink-deep shadow-xs" : "text-ink-muted hover:text-ink-soft"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <div className="template-preview mx-auto w-full max-w-[clamp(520px,52svh,560px)]">
            <div ref={preview} className="template-sheet relative mx-auto max-w-[50svh] overflow-hidden rounded-[3px] shadow-sheet lg:max-w-[52svh]">
              <ResumePage markup={pageSet?.[base] ?? null} />
              <div className="template-next" style={{ clipPath: `inset(0 0 0 ${wipe}%)` }}>
                <ResumePage markup={pageSet?.[next] ?? null} />
              </div>
              <div
                aria-hidden="true"
                className="template-wipe"
                style={{ left: `${wipe}%`, opacity: blend > 0.001 && blend < 0.999 ? 1 : 0 }}
              />
            </div>
            <div className="mt-6 flex items-center justify-center gap-5 max-lg:mt-4 max-lg:flex-col max-lg:gap-3 lg:mx-auto lg:w-full lg:flex-col lg:gap-3 lg:rounded-2xl lg:border lg:border-ink/10 lg:bg-white lg:px-4 lg:py-3 lg:shadow-[0_12px_36px_rgb(18_38_74/0.08)]">
              <div className="flex items-center justify-between max-lg:w-full max-lg:flex-col max-lg:gap-3 lg:w-full lg:gap-6">
                <p className="flex items-baseline justify-center gap-3 text-[17px] leading-[1.4] whitespace-nowrap text-ink-deep">
                  <span className="font-semibold">{templateNames[choice]}</span>
                  <span className="text-[12px] font-normal tracking-[0.08em] text-ink-muted">{String(choiceIndex + 1).padStart(2, "0")} / {String(TEMPLATE_IDS.length).padStart(2, "0")}</span>
                </p>
                <div role="group" aria-label={t.pick} className="flex w-full max-w-[320px] lg:w-auto lg:gap-1">
                  {TEMPLATE_IDS.map((id, index) => (
                    <button
                      key={id}
                      type="button"
                      aria-label={templateNames[id]}
                      title={templateNames[id]}
                      aria-pressed={choiceIndex === index}
                      tabIndex={choiceIndex === index ? 0 : -1}
                      onClick={() => pick(index)}
                      onKeyDown={(event) => {
                        const last = TEMPLATE_IDS.length - 1;
                        const keys: Record<string, number> = {
                          ArrowLeft: index === 0 ? last : index - 1,
                          ArrowRight: index === last ? 0 : index + 1,
                          Home: 0,
                          End: last,
                        };
                        const target = keys[event.key];
                        if (target === undefined) return;
                        event.preventDefault();
                        event.currentTarget.parentElement?.querySelectorAll("button")[target]?.focus({ preventScroll: true });
                        pick(target);
                      }}
                      className="group grid h-10 min-w-0 flex-1 cursor-pointer place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#2554b8] lg:h-7 lg:w-6 lg:flex-none"
                    >
                      <span className="h-1 w-5 rounded-full bg-ink lg:h-0.5 lg:w-4 transition-transform duration-200 group-hover:scale-x-125" style={{ opacity: 0.2 + 0.8 * Math.max(0, 1 - Math.abs(index - position)) }} />
                    </button>
                  ))}
                </div>
              </div>
              <div role="group" aria-label={t.accent} className="flex max-w-[320px] flex-wrap items-center justify-center gap-1 lg:w-full lg:max-w-none lg:flex-nowrap lg:justify-between lg:gap-0 lg:border-t lg:border-ink/10 lg:pt-3">
                {ACCENTS.map(([id, hex]) => (
                  <button
                    key={id}
                    type="button"
                    title={`#${hex.slice(1).toUpperCase()}`}
                    aria-label={`#${hex.slice(1).toUpperCase()}`}
                    aria-pressed={activeAccent?.toLowerCase() === hex.toLowerCase()}
                    onClick={() => {
                      setAccent(hex);
                      showPreview();
                    }}
                    className={`grid size-9 shrink-0 cursor-pointer place-items-center rounded-full transition-shadow duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2554b8] lg:size-7 ${
                      activeAccent?.toLowerCase() === hex.toLowerCase() ? "shadow-[0_0_0_2px_var(--color-white),0_0_0_3.5px_var(--color-ink)]" : "hover:shadow-[0_0_0_3px_rgb(19_34_59/0.12)]"
                    }`}
                  >
                    <span className="size-5 rounded-full shadow-[0_0_0_1px_rgb(19_34_59/0.12)]" style={{ backgroundColor: hex }} />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </Section>
  );
}
