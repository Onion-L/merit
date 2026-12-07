/* What changes per release and per domain: where the site lives, what it says of itself, and where the app is downloaded from. */

export const site = {
  /** The site's own address, without a trailing slash: for the canonical link and link previews. */
  url: "https://merit.example.com",
  title: "Merit — 一个用来写简历的 Mac 应用",
  description: "Merit 是一个只在本地运行的简历编辑器：新建或导入简历，编辑它的八个模块，选一套模板，在 A4 页面上看到它排好，再导出 PDF、PNG、Markdown 或 JSON 备份。",
  github: "https://github.com/Onion-L/merit",
  download: {
    /** Where "下载 Mac 版" goes. Until the app is released it goes nowhere. */
    mac: "#",
    /** What the download asks of the Mac, said under the button. Neither the version nor the universal build has been checked against a packaged app. */
    requirement: "macOS 13 或更新版本 · 通用包",
  },
};
