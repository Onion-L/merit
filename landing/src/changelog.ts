import type { Locale } from "./i18n";

export type ChangeKind = "added" | "improved" | "fixed";

export interface ChangeGroup {
  kind: ChangeKind;
  items: string[];
}

export interface ReleaseEntry {
  version: string;
  date: string;
  tagUrl: string;
  headline: string;
  summary: string;
  groups: ChangeGroup[];
}

export interface ChangelogContent {
  backHome: string;
  title: string;
  subtitle: string;
  viewRelease: string;
  allReleases: string;
  copyLink: string;
  copied: string;
  latest: string;
  kindLabels: Record<ChangeKind, string>;
  releases: ReleaseEntry[];
}

const tagUrl = (version: string) => `https://github.com/Onion-L/merit/releases/tag/${version}`;

export const changelogByLocale: Record<Locale, ChangelogContent> = {
  zh: {
    backHome: "返回 Merit",
    title: "更新日志",
    subtitle: "记录 Merit for Mac 每个版本的新功能、排版改进与问题修复。",
    viewRelease: "GitHub Release",
    allReleases: "全部发布版本",
    copyLink: "复制链接",
    copied: "已复制",
    latest: "最新",
    kindLabels: {
      added: "新增",
      improved: "优化",
      fixed: "修复",
    },
    releases: [
      {
        version: "v0.1.7",
        date: "2026-12-27",
        tagUrl: tagUrl("v0.1.7"),
        headline: "简历排版更稳定，编辑时文字更清晰",
        summary: "修复日期重叠和中英文混排时的过大空格，改善浅色与深色模式下的文字对比度。",
        groups: [
          {
            kind: "improved",
            items: [
              "邮箱和网址各占一整行，较长的模板名称可分两行显示。",
              "简历修改时间、设置说明和保存状态更易读，已填内容与占位提示也更容易区分。",
            ],
          },
          {
            kind: "fixed",
            items: [
              "只填写起止日期的经历也会保留行高，避免日期与下一条经历重叠。",
              "两端对齐时，中文段落中的英文单词和长链接周围不再出现过大的空格。",
              "修复官网模板展示中的色板和导航按钮越界，以及小屏幕上语言切换按钮遮挡联系方式的问题。",
            ],
          },
        ],
      },
      {
        version: "v0.1.6",
        date: "2026-12-26",
        tagUrl: tagUrl("v0.1.6"),
        headline: "全应用动效与交互细节打磨，窄栏富文本工具栏更紧凑",
        summary: "去除高频标签切换的入场延迟，统一弹层与抽屉的过渡曲线，并优化窄面板下的工具栏排布。",
        groups: [
          {
            kind: "added",
            items: [
              "官网新增双语更新日志页面（/changelog），采用粘性双栏时间轴展示版本历史。",
            ],
          },
          {
            kind: "improved",
            items: [
              "窄面板下的富文本工具栏调整为更紧凑的排布。",
              "移除资料库与编辑器标签切换时的冗余入场动画，切换瞬时响应；资料库卡片入场动画每张仅播放一次。",
              "统一菜单、下拉框与日期选择器的触发角缩放动画（更快的 110ms 退场），收窄过渡属性并优化拖拽幽灵块与记录落位动画。",
              "窄屏侧边抽屉支持可打断的滑入滑出、遮罩渐变与 Escape 关闭；卡片、分段控制、色块、月份选择器、保存对勾及单页提示条补充细腻反馈。",
            ],
          },
          {
            kind: "fixed",
            items: [
              "资料库卡片操作菜单支持键盘聚焦显示，修复加载指示器在减弱动画下的表现。",
              "修复 Toast 定时器与拖拽自动滚动定时器在提前关闭或卸载时的清理问题。",
            ],
          },
        ],
      },
      {
        version: "v0.1.5",
        date: "2026-12-13",
        tagUrl: tagUrl("v0.1.5"),
        headline: "有序列表、字号与对齐控制，以及日期选择器",
        summary: "补齐富文本排版的核心控制项，并在起止日期旁提供直观的月份选择器。",
        groups: [
          {
            kind: "added",
            items: [
              "经历要点与技能支持有序列表、单段字号（绝对 pt）与文本对齐（左对齐、居中、右对齐、两端对齐）。",
              "日期输入框旁新增月份选择器，可按年份点选月份。",
            ],
          },
          {
            kind: "improved",
            items: [
              "对齐菜单为每个选项补上对应图标，两端对齐效果在编辑器与导出页面保持一致。",
              "补充 MIT 开源协议、Issue 模板与社区协作文档。",
            ],
          },
        ],
      },
      {
        version: "v0.1.4",
        date: "2026-12-11",
        tagUrl: tagUrl("v0.1.4"),
        headline: "技能模块升级为富文本，跟进 macOS 26 窗口控件",
        summary: "将技能栏统一为与简介一致的富文本块，并更新构建环境以适配系统窗口样式。",
        groups: [
          {
            kind: "added",
            items: [
              "技能模块改为整段富文本编辑，支持加粗、链接、无序与有序列表及多级缩进。",
            ],
          },
          {
            kind: "improved",
            items: [
              "发布流程切换至 macOS 26 Runner，打包后的窗口控件样式与当前系统一致。",
              "官网补充结构化数据、Sitemap 与首屏背景视差滚动。",
            ],
          },
        ],
      },
      {
        version: "v0.1.3",
        date: "2026-12-10",
        tagUrl: tagUrl("v0.1.3"),
        headline: "确保排版中的每个词完整落在页面内",
        summary: "修复边界行宽下文本可能被截断或越界的问题。",
        groups: [
          {
            kind: "fixed",
            items: [
              "修复特定字距与换行的边界情况下，页面文字未被完整保留的问题。",
            ],
          },
          {
            kind: "improved",
            items: [
              "调整 CI 规则，仅修改版本号时跳过重复构建。",
            ],
          },
        ],
      },
      {
        version: "v0.1.2",
        date: "2026-12-10",
        tagUrl: tagUrl("v0.1.2"),
        headline: "关闭窗口后常驻 Dock，符合原生 Mac 习惯",
        summary: "点击窗口关闭按钮不再意外退出应用，可随时从 Dock 唤回。",
        groups: [
          {
            kind: "fixed",
            items: [
              "修复 macOS 上关闭主窗口后无法从 Dock 重新打开的问题，关闭前自动落盘保存。",
            ],
          },
          {
            kind: "improved",
            items: [
              "CI 增加 Cargo 编译缓存，缩短发布构建耗时。",
            ],
          },
        ],
      },
      {
        version: "v0.1.1",
        date: "2026-12-10",
        tagUrl: tagUrl("v0.1.1"),
        headline: "全新 DMG 安装界面与 Liquid Glass 应用图标",
        summary: "打磨 macOS 首次下载与安装时的视觉体验。",
        groups: [
          {
            kind: "improved",
            items: [
              "重做 DMG 安装器背景与拖拽引导布局。",
              "更新应用图标为 Liquid Glass 风格。",
            ],
          },
        ],
      },
      {
        version: "v0.1.0",
        date: "2026-12-10",
        tagUrl: tagUrl("v0.1.0"),
        headline: "Merit 首个公开发布版本",
        summary: "纯本地、无账号的 Mac 简历编辑器正式上线，覆盖导入、编排、预览与多格式导出完整流程。",
        groups: [
          {
            kind: "added",
            items: [
              "内置九套专业模板（新增紧凑校招、现代页眉、非对称侧栏三套模板）。",
              "接入系统原生保存面板，导出 PDF / PNG 时可自由选择目录与文件名。",
              "导出的 PDF 内嵌模板与模块结构元数据，重新导入可完整还原排版。",
              "支持从 Markdown 读取自定义模块，以及模块和经历条目的拖拽排序。",
            ],
          },
          {
            kind: "improved",
            items: [
              "点击预览页面任意段落即可自动展开并滚动至左侧对应编辑项。",
              "收紧模块折叠动画阻尼，展开与收起更干脆利落。",
            ],
          },
        ],
      },
    ],
  },
  en: {
    backHome: "Back to Merit",
    title: "Changelog",
    subtitle: "New features, layout refinements, and fixes for every Merit for Mac release.",
    viewRelease: "GitHub Release",
    allReleases: "All releases",
    copyLink: "Copy link",
    copied: "Copied",
    latest: "Latest",
    kindLabels: {
      added: "Added",
      improved: "Improved",
      fixed: "Fixed",
    },
    releases: [
      {
        version: "v0.1.7",
        date: "2026-12-27",
        tagUrl: tagUrl("v0.1.7"),
        headline: "More reliable résumé layouts and clearer text",
        summary: "Fixes overlapping dates and uneven spacing in mixed Chinese and English text, and improves contrast in light and dark modes.",
        groups: [
          {
            kind: "improved",
            items: [
              "Email and website fields now use the full row. Long template names can wrap to a second line.",
              "Edit times, settings notes, and save status are easier to read. Entered values stand out from placeholders.",
            ],
          },
          {
            kind: "fixed",
            items: [
              "Entries with only dates now keep enough space to avoid overlapping the next entry.",
              "Justified Chinese paragraphs no longer leave large gaps around English words and long links.",
              "The website’s template gallery keeps color swatches and navigation buttons in view, and the language switcher stays clear of contact details on small screens.",
            ],
          },
        ],
      },
      {
        version: "v0.1.6",
        date: "2026-12-26",
        tagUrl: tagUrl("v0.1.6"),
        headline: "Polished animations and interaction feedback, plus compact rich-text toolbars",
        summary: "Removes delay on high-frequency tab switching, unifies popup and sheet motion curves, and tightens rich-text toolbars for narrow panels.",
        groups: [
          {
            kind: "added",
            items: [
              "Added a bilingual changelog timeline page (/changelog) to the landing site.",
            ],
          },
          {
            kind: "improved",
            items: [
              "Made rich-text toolbars more compact for narrow editor panels.",
              "Removed screen-enter animation replays on tab switches so navigation feels instant, and played each library card entrance only once.",
              "Added origin-aware popup transitions with strong ease-out and a quicker 110ms exit, replaced transition-all, moved drag ghosts to GPU transforms, and animated record drops.",
              "Made compact-window sheets interruptible with slide-out exit, backdrop fade, and Escape dismissal, and refined Card, SegmentedControl, ColorSwatches, MonthPicker, Saved check, and fit-banner feedback.",
            ],
          },
          {
            kind: "fixed",
            items: [
              "Made library card action menus visible on keyboard focus and kept the loading spinner turning under reduced motion.",
              "Cleaned up Toast auto-dismiss timers and drag auto-scroll timers on early close or unmount.",
            ],
          },
        ],
      },
      {
        version: "v0.1.5",
        date: "2026-12-13",
        tagUrl: tagUrl("v0.1.5"),
        headline: "Ordered lists, font size & alignment controls, and a month picker",
        summary: "Completes core rich-text controls and adds a quick year-and-month picker beside date fields.",
        groups: [
          {
            kind: "added",
            items: [
              "Bullet fields and skills now support ordered lists, per-run font sizes (in pt), and block alignment (left, center, right, justify).",
              "Added a month picker popover beside start and end date fields.",
            ],
          },
          {
            kind: "improved",
            items: [
              "Added visual icons to each option in the alignment menu, with justified blocks matching between editor and export.",
              "Added the MIT License, issue templates, and community docs.",
            ],
          },
        ],
      },
      {
        version: "v0.1.4",
        date: "2026-12-11",
        tagUrl: tagUrl("v0.1.4"),
        headline: "Skills upgraded to rich text, built for macOS 26 window controls",
        summary: "Unifies skills into a single rich-text block and moves release builds to macOS 26.",
        groups: [
          {
            kind: "added",
            items: [
              "Converted Skills into one rich-text editor with bold, links, bulleted and numbered lists, and nested indentation.",
            ],
          },
          {
            kind: "improved",
            items: [
              "Release builds now run on macOS 26 so packaged window controls match the current OS.",
              "Added structured data, sitemap, and hero background parallax on the landing site.",
            ],
          },
        ],
      },
      {
        version: "v0.1.3",
        date: "2026-12-10",
        tagUrl: tagUrl("v0.1.3"),
        headline: "Keep every word cleanly on the page",
        summary: "Fixes edge-case line wrapping where text could be clipped or pushed out of bounds.",
        groups: [
          {
            kind: "fixed",
            items: [
              "Fixed layout edge cases so every word stays intact inside page bounds.",
            ],
          },
          {
            kind: "improved",
            items: [
              "Skipped redundant CI runs on version-bump-only commits.",
            ],
          },
        ],
      },
      {
        version: "v0.1.2",
        date: "2026-12-10",
        tagUrl: tagUrl("v0.1.2"),
        headline: "Stay in the Dock when closing the window",
        summary: "Matches native macOS expectations by keeping the app ready in the Dock after saving.",
        groups: [
          {
            kind: "fixed",
            items: [
              "Kept Merit running in the Dock when closing the main window, saving pending changes first.",
            ],
          },
          {
            kind: "improved",
            items: [
              "Added Cargo caching in CI to speed up release builds.",
            ],
          },
        ],
      },
      {
        version: "v0.1.1",
        date: "2026-12-10",
        tagUrl: tagUrl("v0.1.1"),
        headline: "Styled macOS DMG installer and Liquid Glass icon",
        summary: "Polishes the first-run download and drag-to-Applications experience on macOS.",
        groups: [
          {
            kind: "improved",
            items: [
              "Redesigned the DMG installer layout and background guide.",
              "Updated the app icon to the Liquid Glass look.",
            ],
          },
        ],
      },
      {
        version: "v0.1.0",
        date: "2026-12-10",
        tagUrl: tagUrl("v0.1.0"),
        headline: "First public release of Merit",
        summary: "A focused, local-first resume editor for Mac covering import, live A4 editing, and multi-format export.",
        groups: [
          {
            kind: "added",
            items: [
              "Nine built-in templates, adding compact-career, modern-header, and asymmetric-sidebar.",
              "Native macOS save panel for choosing export location and filename.",
              "PDF exports embed template and section metadata so re-importing restores layout faithfully.",
              "Markdown import for custom sections plus drag-to-reorder for sections and records.",
            ],
          },
          {
            kind: "improved",
            items: [
              "Clicking any block in the preview unfolds and scrolls straight to the matching entry on the left.",
              "Made section folding animations firmer and quicker.",
            ],
          },
        ],
      },
    ],
  },
};

export function getChangelog(locale: Locale): ChangelogContent {
  return changelogByLocale[locale];
}
