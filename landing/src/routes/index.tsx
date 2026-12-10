// The one page of the site: the app writing a résumé, then what is worth knowing about it.
import { createFileRoute } from "@tanstack/react-router";
import { DownloadCta } from "../components/DownloadCta";
import { Features } from "../components/Features";
import { Footer } from "../components/Footer";
import { Hero } from "../components/Hero";
import { Pillars } from "../components/Pillars";
import { Templates } from "../components/Templates";
import { LocaleProvider, normalizeLocale } from "../i18n";
import type { Locale } from "../i18n";
import { pageUrl, site, siteMeta, structuredData } from "../site.config";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { lang?: "en" } => (search.lang === "en" ? { lang: "en" } : {}),
  head: ({ match }) => {
    const locale = normalizeLocale((match.search as { lang?: unknown } | undefined)?.lang);
    const meta = siteMeta[locale];
    const canonical = pageUrl(locale);
    return {
      meta: [
        { title: meta.title },
        { name: "description", content: meta.description },
        { property: "og:title", content: meta.title },
        { property: "og:description", content: meta.description },
        { property: "og:url", content: canonical },
        { property: "og:image:alt", content: meta.title },
        { property: "og:locale", content: meta.ogLocale },
        { property: "og:locale:alternate", content: siteMeta[locale === "en" ? "zh" : "en"].ogLocale },
        { name: "twitter:title", content: meta.title },
        { name: "twitter:description", content: meta.description },
        { name: "twitter:image", content: `${site.url}/og.jpg` },
        { name: "twitter:image:alt", content: meta.title },
      ],
      links: [
        { rel: "canonical", href: canonical },
        // the same page in the other language, and the default for anyone whose language is neither
        { rel: "alternate", hrefLang: "zh-CN", href: pageUrl("zh") },
        { rel: "alternate", hrefLang: "en", href: pageUrl("en") },
        { rel: "alternate", hrefLang: "x-default", href: pageUrl("zh") },
      ],
    };
  },
  component: Home,
});

function Home() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const locale = normalizeLocale(search.lang);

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
      <main>
        {/* what a search engine reads of the app; `<` is escaped so the copy can never close the tag */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData(locale)).replace(/</g, "\\u003c") }}
        />
        <Hero />
        <Pillars />
        <Templates />
        <Features />
        <DownloadCta />
        <Footer />
      </main>
    </LocaleProvider>
  );
}
