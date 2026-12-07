// The ask again, at the end of the page: the first screen's light and glass, with nothing in them but the button.
import { content } from "../content";
import { site } from "../site.config";
import { DownloadButton } from "./DownloadButton";

export function DownloadCta() {
  return (
    <section aria-label="下载 Merit" className="relative overflow-hidden bg-frost text-ink">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <img src="/hero-bg.webp" alt="" width={2880} height={1800} className="absolute inset-0 block size-full select-none object-cover object-[50%_100%]" />
      </div>
      <div className="relative mx-auto flex w-full max-w-[1200px] flex-col items-center px-6 py-20 text-center md:py-32">
        <div className="w-full max-w-[760px] rounded-[28px] bg-linear-[155deg,rgba(255,255,255,0.68)_0%,rgba(244,248,253,0.42)_100%] px-6 py-12 shadow-bezel backdrop-blur-[22px] backdrop-saturate-[1.2] md:px-16 md:py-16">
          <h2 className="text-[28px] leading-[1.3] font-semibold tracking-[-0.03em] text-ink-deep md:text-[40px] md:leading-[1.15]">
            <span className="block md:inline">{content.cta.titleLine1}</span>
            <span className="block md:inline">{content.cta.titleLine2}</span>
          </h2>
          <p className="mt-4 text-[16px] leading-[1.6] text-ink-soft">{content.cta.note}</p>
          <DownloadButton size="large" className="mt-8" />
          <p className="mt-5 text-[13.5px] leading-[1.5] text-ink-muted">{site.download.requirement}</p>
        </div>
      </div>
    </section>
  );
}
