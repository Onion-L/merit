// The changelog page (`/changelog`): a calm two-column sticky timeline of Merit's releases.
import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { getChangelog } from "../changelog";
import type { ChangeKind, ChangelogContent } from "../changelog";
import { DownloadButton } from "../components/DownloadButton";
import { Icon } from "../components/Icon";
import { LanguageToggle } from "../components/LanguageToggle";
import { LocaleProvider, normalizeLocale } from "../i18n";
import type { Locale } from "../i18n";
import { changelogMeta, changelogUrl, site, siteMeta } from "../site.config";

export const Route = createFileRoute("/changelog")({
  validateSearch: (search: Record<string, unknown>): { lang?: "en" } => (search.lang === "en" ? { lang: "en" } : {}),
  head: ({ match }) => {
    const locale = normalizeLocale((match.search as { lang?: unknown } | undefined)?.lang);
    const meta = changelogMeta[locale];
    const canonical = changelogUrl(locale);
    return {
      meta: [
        { title: meta.title },
        { name: "description", content: meta.description },
        { property: "og:title", content: meta.title },
        { property: "og:description", content: meta.description },
        { property: "og:url", content: canonical },
        { property: "og:image:alt", content: meta.title },
        { property: "og:locale", content: siteMeta[locale].ogLocale },
        { property: "og:locale:alternate", content: siteMeta[locale === "en" ? "zh" : "en"].ogLocale },
        { name: "twitter:title", content: meta.title },
        { name: "twitter:description", content: meta.description },
        { name: "twitter:image", content: `${site.url}/og.jpg` },
        { name: "twitter:image:alt", content: meta.title },
      ],
      links: [
        { rel: "canonical", href: canonical },
        { rel: "alternate", hrefLang: "zh-CN", href: changelogUrl("zh") },
        { rel: "alternate", hrefLang: "en", href: changelogUrl("en") },
        { rel: "alternate", hrefLang: "x-default", href: changelogUrl("zh") },
      ],
    };
  },
  component: ChangelogPage,
});

function KindDot({ kind }: { kind: ChangeKind }) {
  const color = kind === "added" ? "bg-[#2554b8]" : kind === "fixed" ? "bg-[#15803d]" : "bg-ink-muted";
  return <span aria-hidden="true" className={`inline-block size-1.5 shrink-0 rounded-full ${color}`} />;
}

function CopyAnchorButton({ version, copy }: { version: string; copy: ChangelogContent }) {
  const [done, setDone] = useState(false);
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const onCopy = () => {
    const url = `${window.location.origin}${window.location.pathname}${window.location.search}#${version}`;
    void navigator.clipboard?.writeText(url).then(() => {
      window.clearTimeout(timerRef.current);
      setDone(true);
      timerRef.current = window.setTimeout(() => setDone(false), 1600);
    });
  };

  return (
    <button
      type="button"
      onClick={onCopy}
      aria-label={`${copy.copyLink} ${version}`}
      className="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[12px] text-ink-muted transition-colors duration-150 hover:bg-mist hover:text-ink-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2554b8]"
    >
      <Icon name={done ? "check" : "link"} size={12} />
      <span>{done ? copy.copied : copy.copyLink}</span>
    </button>
  );
}

function ChangelogPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const locale = normalizeLocale(search.lang);
  const copy = getChangelog(locale);
  const homeSearch = locale === "en" ? { lang: "en" as const } : {};

  const setLocale = (next: Locale) => {
    if (next === locale) return;
    void navigate({
      search: next === "en" ? { lang: "en" } : {},
      replace: true,
      resetScroll: false,
    });
  };

  return (
    <LocaleProvider value={{ locale, setLocale }}>
      <div className="min-h-dvh bg-white text-ink">
        <header className="sticky top-0 z-20 border-b border-line bg-white/85 backdrop-blur-md">
          <div className="mx-auto flex h-16 w-full max-w-[1120px] items-center justify-between gap-4 px-6 max-sm:px-5">
            <Link
              to="/"
              search={homeSearch}
              className="inline-flex items-center gap-2 rounded-lg py-1 pr-2 text-[14px] font-medium text-ink-deep transition-colors duration-150 hover:text-ink-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2554b8]"
            >
              <img
                src="/icon-108.png"
                srcSet="/icon-108.png 2x, /icon-162.png 3x"
                alt=""
                width={22}
                height={22}
                className="size-[22px] rounded-[5px]"
              />
              <span>{copy.backHome}</span>
            </Link>
            <div className="flex items-center gap-5 max-sm:gap-3">
              <LanguageToggle size="sm" />
              <DownloadButton className="!h-9 !px-4 !text-[13px] max-sm:hidden" />
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1000px] px-6 pt-16 pb-12 max-sm:px-5 max-sm:pt-12">
          <div className="border-b border-line pb-12">
            <h1 className="text-[clamp(32px,3.6vw,44px)] leading-[1.08] font-semibold tracking-[-0.03em] text-ink-deep">
              {copy.title}
            </h1>
            <p className="mt-3 max-w-[540px] text-[16px] leading-[1.6] text-ink-soft">
              {copy.subtitle}
            </p>
          </div>

          <div className="relative flex flex-col">
            {copy.releases.map((release, index) => {
              const first = index === 0;
              const last = index === copy.releases.length - 1;
              return (
                <article
                  key={release.version}
                  id={release.version}
                  className="group relative grid scroll-mt-24 grid-cols-1 gap-6 border-b border-line py-14 last:border-b-0 md:grid-cols-[220px_1fr] md:gap-12"
                >
                  {/* Keep the timeline spine anchored to the entry so scrolling the sticky rail never shifts the line. */}
                  {copy.releases.length > 1 && (
                    <span
                      aria-hidden="true"
                      className={`hidden md:pointer-events-none md:absolute md:left-[4.5px] md:block md:w-px md:bg-line ${
                        first ? "md:top-[62px] md:bottom-0" : last ? "md:top-0 md:h-[62px]" : "md:top-0 md:bottom-0"
                      }`}
                    />
                  )}
                  <div className="md:sticky md:top-24 md:self-start">
                    <div className="relative flex flex-col gap-2.5 pl-6 md:pl-7">
                      <span
                        aria-hidden="true"
                        className={`absolute top-1.5 left-0 size-2.5 rounded-full ring-4 ring-white ${
                          first ? "bg-navy" : "bg-ink/20"
                        }`}
                      />
                      <div className="flex items-center gap-2">
                        <a
                          href={`#${release.version}`}
                          className="inline-flex items-center rounded-md bg-mist px-2 py-0.5 text-[13px] font-semibold tabular-nums tracking-[-0.01em] text-ink-deep transition-colors duration-150 hover:bg-frost focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2554b8]"
                        >
                          {release.version}
                        </a>
                        {first && (
                          <span className="rounded-full border border-line px-2 py-0.5 text-[11px] font-medium text-ink-soft">
                            {copy.latest}
                          </span>
                        )}
                      </div>
                      <time dateTime={release.date} className="text-[13.5px] tabular-nums text-ink-muted">
                        {release.date}
                      </time>
                      <div className="flex items-center gap-2 pt-0.5">
                        <a
                          href={release.tagUrl}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="inline-flex items-center gap-1 text-[12px] font-medium text-ink-muted transition-colors duration-150 hover:text-ink-deep"
                        >
                          <span>{copy.viewRelease}</span>
                          <Icon name="arrow-up" size={11} className="rotate-45" />
                        </a>
                      </div>
                    </div>
                  </div>

                  <div className="max-w-[640px] min-w-0">
                    <div className="flex items-start justify-between gap-4">
                      <h2 className="text-[21px] leading-[1.32] font-semibold tracking-[-0.02em] text-ink-deep">
                        {release.headline}
                      </h2>
                      <div className="shrink-0 opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-within:opacity-100 max-sm:opacity-100">
                        <CopyAnchorButton version={release.version} copy={copy} />
                      </div>
                    </div>
                    <p className="mt-2.5 text-[15px] leading-[1.65] text-ink-soft">{release.summary}</p>

                    <div className="mt-7 flex flex-col gap-6">
                      {release.groups.map((group) => (
                        <section key={group.kind} className="flex flex-col gap-2.5">
                          <h3 className="flex items-center gap-2 text-[12.5px] font-semibold tracking-[0.01em] text-ink-deep">
                            <KindDot kind={group.kind} />
                            <span>{copy.kindLabels[group.kind]}</span>
                          </h3>
                          <ul className="flex flex-col gap-2 pl-3.5 text-[14.5px] leading-[1.65] text-ink-soft">
                            {group.items.map((item) => (
                              <li key={item} className="list-disc marker:text-ink/25">
                                {item}
                              </li>
                            ))}
                          </ul>
                        </section>
                      ))}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </main>

        <footer className="mx-auto w-full max-w-[1120px] px-6 py-10 max-sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6 text-[13px] text-ink-muted">
            <a
              href={`${site.github}/releases`}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-1.5 font-medium text-ink-soft underline decoration-ink/20 underline-offset-4 transition-colors duration-150 hover:text-ink hover:decoration-ink/50"
            >
              {copy.allReleases}
              <Icon name="arrow-up" size={13} className="rotate-45" />
            </a>
            <span>© {new Date().getFullYear()} Merit</span>
          </div>
        </footer>
      </div>
    </LocaleProvider>
  );
}
