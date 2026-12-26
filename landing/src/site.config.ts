/* What changes per release and per domain: where the site lives, what it says of itself, and where the app is downloaded from. */
import type { Locale } from "./i18n";

export const site = {
  /** The site's own address, without a trailing slash: for the canonical link and link previews. */
  url: "https://merit.onionl.dev",
  github: "https://github.com/Onion-L/merit",
  download: {
    /** Direct link to the fixed-name asset in the latest GitHub Release (matches .github/workflows/release.yml). */
    mac: "https://github.com/Onion-L/merit/releases/latest/download/Merit-macos-universal.dmg",
  },
};

/** The page's address in each language: the root for Simplified Chinese, `?lang=en` for English. */
export function pageUrl(locale: Locale): string {
  return locale === "en" ? `${site.url}/?lang=en` : `${site.url}/`;
}

/** The changelog page's address in each language. */
export function changelogUrl(locale: Locale): string {
  return locale === "en" ? `${site.url}/changelog?lang=en` : `${site.url}/changelog`;
}

export const changelogMeta: Record<Locale, { title: string; description: string }> = {
  zh: {
    title: "更新日志 — Merit",
    description: "记录 Merit for Mac 每个版本的新功能、排版改进与问题修复。",
  },
  en: {
    title: "Changelog — Merit",
    description: "New features, layout refinements, and fixes for every Merit for Mac release.",
  },
};

export const siteMeta: Record<Locale, { title: string; description: string; requirement: string; ogLocale: string; htmlLang: string }> = {
  zh: {
    title: "Merit — 专注内容与排版的 Mac 本地简历编辑器",
    description: "Merit 是一款纯本地运行的 Mac 简历编辑器。支持从 PDF、Word、Markdown 导入或空白新建，自由编排八大简历模块，实时预览 A4 分页效果，并一键导出 PDF、PNG、Markdown 与 JSON 备份。",
    requirement: "macOS 14 或更新版本 · 通用安装包",
    ogLocale: "zh_CN",
    htmlLang: "zh-CN",
  },
  en: {
    title: "Merit — A local-first resume editor for Mac",
    description: "Merit is a local-first resume editor for Mac. Import from PDF, Word, or Markdown, arrange eight modular sections, preview live A4 pagination, and export to PDF, PNG, Markdown, or JSON.",
    requirement: "macOS 14 or later · Universal",
    ogLocale: "en_US",
    htmlLang: "en",
  },
};

/** What a search engine reads of the app, in the language the page is in. */
export function structuredData(locale: Locale): Record<string, unknown> {
  const meta = siteMeta[locale];
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Merit",
    applicationCategory: "BusinessApplication",
    operatingSystem: "macOS 14 or later",
    description: meta.description,
    inLanguage: meta.htmlLang,
    url: pageUrl(locale),
    downloadUrl: site.download.mac,
    image: `${site.url}/og.jpg`,
    screenshot: `${site.url}/og.jpg`,
    sameAs: [site.github],
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  };
}
