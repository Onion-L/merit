// The page's last line: where the code is, and the one thing to remember about where a résumé lives.
import { getContent } from "../content";
import { useLocale } from "../i18n";
import { site } from "../site.config";
import { Icon } from "./Icon";
import { LanguageToggle } from "./LanguageToggle";

export function Footer() {
  const { locale } = useLocale();
  const content = getContent(locale);

  return (
    <footer className="mx-auto w-full max-w-[1200px] px-6 py-10 max-sm:px-5 md:px-10">
      <div className="flex flex-col gap-4 border-t border-ink/10 pt-8 text-[13.5px] leading-[1.6] text-ink-muted md:flex-row md:items-center md:justify-between">
        <p className="max-w-[560px]">{content.footer.privacy}</p>
        <div className="flex shrink-0 flex-wrap items-center gap-6">
          <LanguageToggle />
          <a
            href={site.github}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1.5 font-medium text-ink-soft underline decoration-ink/20 underline-offset-4 transition-colors duration-150 hover:text-ink hover:decoration-ink/50 max-sm:min-h-11"
          >
            {content.footer.github}
            <Icon name="arrow-up" size={14} className="rotate-45" />
          </a>
          <span>© {new Date().getFullYear()} {content.name}</span>
        </div>
      </div>
    </footer>
  );
}
