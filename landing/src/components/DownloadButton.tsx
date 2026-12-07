// The download CTA button: the one thing the site asks of a visitor.
import { getContent } from "../content";
import { useLocale } from "../i18n";
import { site } from "../site.config";

export function DownloadButton({ size = "regular", className = "" }: { size?: "regular" | "large"; className?: string }) {
  const { locale } = useLocale();
  const content = getContent(locale);

  return (
    <a
      href={site.download.mac}
      className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-navy text-white shadow-cta transition-[background-color,transform,box-shadow] duration-160 ease-(--ease-out-soft) hover:-translate-y-px hover:bg-navy-hover hover:shadow-cta-hover focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[#2554b8] active:scale-[0.985] motion-reduce:transition-none ${
        size === "large" ? "h-12 px-7 text-[15.5px] leading-normal font-medium tracking-[-0.005em]" : "h-11 px-[22px] text-[14.5px] leading-normal font-medium tracking-[-0.005em]"
      } ${className}`}
    >
      <svg width={size === "large" ? 16 : 15} height={size === "large" ? 16 : 15} viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path
          d="M8 2.25v7.5m0 0L4.75 6.5M8 9.75l3.25-3.25M3 13.25h10"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span>{content.download}</span>
    </a>
  );
}
