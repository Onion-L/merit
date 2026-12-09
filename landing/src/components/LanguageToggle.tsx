// Minimal inline bilingual switcher for Simplified Chinese and English.
import { getContent } from "../content";
import { useLocale } from "../i18n";
import type { Locale } from "../i18n";

const OPTIONS: { id: Locale; short: string; label: string }[] = [
  { id: "zh", short: "中文", label: "简体中文" },
  { id: "en", short: "EN", label: "English" },
];

export function LanguageToggle({ size = "md" }: { size?: "sm" | "md" }) {
  const { locale, setLocale } = useLocale();
  const content = getContent(locale);

  return (
    <div
      role="group"
      aria-label={content.languageSwitchLabel}
      className={`inline-flex items-center gap-1.5 ${size === "sm" ? "text-[12.5px]" : "text-[13.5px]"}`}
    >
      {OPTIONS.map((opt, index) => {
        const active = locale === opt.id;
        return (
          <span key={opt.id} className="inline-flex items-center gap-1.5">
            {index > 0 && <span aria-hidden="true" className="text-ink/20">/</span>}
            <button
              type="button"
              lang={opt.id === "zh" ? "zh-CN" : "en"}
              aria-label={opt.label}
              aria-pressed={active}
              onClick={() => setLocale(opt.id)}
              className={`cursor-pointer rounded px-0.5 py-0.5 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2554b8] max-sm:flex max-sm:min-h-11 max-sm:min-w-11 max-sm:items-center max-sm:justify-center ${
                active ? "font-medium text-ink-soft" : "text-ink-muted/75 hover:text-ink-deep"
              }`}
            >
              {opt.short}
            </button>
          </span>
        );
      })}
    </div>
  );
}
