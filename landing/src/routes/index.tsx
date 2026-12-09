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
import { site, siteMeta } from "../site.config";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { lang?: "en" } => (search.lang === "en" ? { lang: "en" } : {}),
  head: ({ match }) => {
    const locale = normalizeLocale((match.search as { lang?: unknown } | undefined)?.lang);
    const meta = siteMeta[locale];
    const pageUrl = locale === "en" ? `${site.url}/?lang=en` : site.url;
    return {
      meta: [
        { title: meta.title },
        { name: "description", content: meta.description },
        { property: "og:title", content: meta.title },
        { property: "og:description", content: meta.description },
        { property: "og:url", content: pageUrl },
        { property: "og:image:alt", content: meta.title },
        { property: "og:locale", content: meta.ogLocale },
      ],
      links: [{ rel: "canonical", href: pageUrl }],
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
