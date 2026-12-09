// The ask again, at the end of the page: open typography and the download action resting directly on the frost canvas.
import { getContent } from "../content";
import { useLocale } from "../i18n";
import { siteMeta } from "../site.config";
import { DownloadButton } from "./DownloadButton";
import { Reveal } from "./Reveal";

export function DownloadCta() {
  const { locale } = useLocale();
  const content = getContent(locale);
  const meta = siteMeta[locale];

  return (
    <section aria-label={content.cta.ariaLabel} className="relative overflow-hidden bg-frost text-ink">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <img
          src="/hero-bg.webp"
          alt=""
          width={2880}
          height={1800}
          className="absolute inset-0 block size-full select-none object-cover object-[50%_100%] [-webkit-user-drag:none]"
        />
        <div className="absolute inset-0 bg-radial-[72%_80%_at_50%_50%] from-white/45 via-white/15 to-transparent" />
      </div>
      <div className="relative mx-auto flex w-full max-w-[1200px] flex-col items-center px-6 py-24 text-center max-sm:px-5 max-sm:py-20 md:px-10 md:py-36">
        <Reveal className="flex max-w-[600px] flex-col items-center">
          <img
            src="/icon-108.png"
            srcSet="/icon-108.png 2x, /icon-162.png 3x"
            alt=""
            aria-hidden="true"
            width={56}
            height={56}
            className="mb-7 size-[56px] select-none drop-shadow-[0_10px_24px_rgba(18,36,66,0.18)]"
          />
          <h2 className="text-[30px] leading-[1.25] font-semibold tracking-[-0.03em] text-ink-deep md:text-[42px] md:leading-[1.15]">
            <span className="block sm:inline">{content.cta.titleLine1}</span>
            <span className="block sm:inline">{content.cta.titleLine2}</span>
          </h2>
          <p className="mt-4 max-w-[460px] text-[16px] leading-[1.65] text-ink-soft">{content.cta.note}</p>
          <DownloadButton size="large" className="mt-8 max-sm:w-full max-sm:max-w-[320px]" />
          <p className="mt-4 text-[13px] leading-[1.5] text-ink-muted">{meta.requirement}</p>
        </Reveal>
      </div>
    </section>
  );
}
