// The first screen: what this is, the one thing to do, and the app writing a résumé. Its measures are in the
// viewport's own units, so it is one composition at every size: the window keeps its share of the width.
import { useEffect, useRef } from "react";
import { getContent } from "../content";
import { useLocale } from "../i18n";
import { AppWindow } from "./AppWindow";
import { DownloadButton } from "./DownloadButton";
import { LanguageToggle } from "./LanguageToggle";

export function Hero() {
  const { locale } = useLocale();
  const content = getContent(locale);
  const bgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const img = bgRef.current;
      if (img) img.style.transform = `translateY(${window.scrollY * 0.3}px)`;
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); };
  }, []);

  return (
    <section aria-label={content.name} className="relative flex w-full flex-col overflow-hidden bg-frost text-ink sm:min-h-dvh">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <img
          ref={bgRef}
          src="/hero-bg.webp"
          alt=""
          width={2880}
          height={1800}
          className="absolute inset-0 block size-full select-none object-cover object-center [-webkit-user-drag:none] will-change-transform"
        />
      </div>
      <div className="relative z-2 mx-auto flex w-full max-w-[1280px] flex-1 flex-col justify-start px-10 pt-[clamp(68px,10vh,108px)] pb-[clamp(44px,6vh,68px)] max-[900px]:px-5 max-sm:pt-[76px] max-sm:pb-14">
        <div className="absolute top-5 right-10 max-[900px]:top-4 max-[900px]:right-5">
          <LanguageToggle size="sm" />
        </div>
        <header className="flex w-full items-center justify-between gap-6 pb-[clamp(46px,6.8vh,72px)] max-[900px]:flex-col max-[900px]:items-start max-[900px]:gap-[18px] max-sm:gap-6 max-sm:pb-9">
          <div className="flex min-w-0 items-center gap-4 max-sm:gap-3.5">
            <img
              src="/icon-108.png"
              srcSet="/icon-108.png 2x, /icon-162.png 3x"
              alt={content.iconAlt}
              width={54}
              height={54}
              className="size-[54px] shrink-0 drop-shadow-[0_8px_18px_rgba(18,36,66,0.2)] max-sm:size-12"
            />
            <div className="flex flex-col gap-1">
              <h1 className="text-[clamp(32px,2.75vw,39px)] leading-[1.04] font-semibold tracking-[-0.03em] text-ink-deep max-sm:text-[36px]">
                {content.name}
              </h1>
              <p className="text-[15.5px] leading-[1.45] text-ink-soft max-sm:mt-1.5 max-sm:text-[15px] max-sm:leading-[1.55]">{content.tagline}</p>
            </div>
          </div>
          <DownloadButton className="max-sm:h-12 max-sm:w-full" />
        </header>
        <div className="mx-auto w-full max-w-[min(1200px,84vw)] max-[900px]:max-w-full">
          <div className="rounded-[20px] bg-linear-[155deg,rgba(255,255,255,0.68)_0%,rgba(244,248,253,0.42)_100%] p-[11px] shadow-bezel backdrop-blur-[22px] backdrop-saturate-[1.2] transition-[transform,box-shadow] duration-[360ms] ease-(--ease-out-soft) hover:-translate-y-1 hover:shadow-bezel-hover motion-reduce:transition-none max-[900px]:rounded-[14px] max-[900px]:p-2">
            <AppWindow className="rounded-[11px]" />
          </div>
        </div>
      </div>
    </section>
  );
}
