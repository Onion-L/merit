/* What changes per release and per domain: where the site lives, what it says of itself, and where the app is downloaded from. */
import type { Locale } from "./i18n";

export const site = {
  /** The site's own address, without a trailing slash: for the canonical link and link previews. */
  url: "https://merit.example.com",
  github: "https://github.com/Onion-L/merit",
  download: {
    /** Where "下载 Mac 版" / "Download for Mac" goes. Until the app is released it goes nowhere. */
    mac: "#",
  },
};

export const siteMeta: Record<Locale, { title: string; description: string; requirement: string; ogLocale: string; htmlLang: string }> = {
  zh: {
    title: "Merit — 专注内容与排版的 Mac 本地简历编辑器",
    description: "Merit 是一款纯本地运行的 Mac 简历编辑器。支持从 PDF、Word、Markdown 导入或空白新建，自由编排八大简历模块，实时预览 A4 分页效果，并一键导出 PDF、PNG、Markdown 与 JSON 备份。",
    /** Neither the version nor the universal build has been checked against a packaged app. */
    requirement: "macOS 13 或更新版本 · 通用安装包",
    ogLocale: "zh_CN",
    htmlLang: "zh-CN",
  },
  en: {
    title: "Merit — A local-first resume editor for Mac",
    description: "Merit is a local-first resume editor for Mac. Import from PDF, Word, or Markdown, arrange eight modular sections, preview live A4 pagination, and export to PDF, PNG, Markdown, or JSON.",
    requirement: "macOS 13 or later · Universal",
    ogLocale: "en_US",
    htmlLang: "en",
  },
};
