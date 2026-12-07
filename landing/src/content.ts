// What the page says in Simplified Chinese and English, apart from the app's own UI strings inside the window.
import type { Locale } from "./i18n";
import type { TemplateId } from "./window/types";

export interface PageContent {
  name: string;
  iconAlt: string;
  tagline: string;
  download: string;
  languageSwitchLabel: string;
  pillars: { title: string; text: string }[];
  templates: {
    title: string;
    tag: string;
    lead: string;
    lines: Record<TemplateId, string>;
    pick: string;
    accent: string;
    accentNote: string;
    sampleLabel: string;
    sampleZh: string;
    sampleEn: string;
  };
  features: {
    title: string;
    tag: string;
    lead: string;
    list: { icon: string; title: string; text: string }[];
  };
  cta: {
    ariaLabel: string;
    titleLine1: string;
    titleLine2: string;
    note: string;
  };
  footer: {
    privacy: string;
    github: string;
  };
}

export const contentByLocale: Record<Locale, PageContent> = {
  zh: {
    name: "Merit",
    iconAlt: "Merit 图标",
    tagline: "专注内容与排版的 Mac 本地简历编辑器。",
    download: "下载 Mac 版",
    languageSwitchLabel: "切换界面语言",

    /** Three things worth knowing before anything else, just under the first screen. */
    pillars: [
      {
        title: "预览即成品",
        text: "编辑区旁就是真实的 A4 分页效果。导出 PDF 或 PNG 时共用同一套排版引擎，不会在导出后走样错行。",
      },
      {
        title: "样式随简历保存",
        text: "内置九套专业模板。宽松、标准、紧凑三档一次设定字号、行距、间距与页边距，也可逐项微调字体与强调色。样式与内容一同存盘，导出备份即可完整还原。",
      },
      {
        title: "纯本地，无账号",
        text: "无需注册登录，不设云端服务器，也从不联网。你的所有履历与导出文件，自始至终只留在你的 Mac 上。",
      },
    ],

    templates: {
      title: "一套内容，九种版式。",
      tag: "模板与样式",
      lead: "每套模板都预设了协调的字体与强调色。点击任意模板缩略图，实时查看同一份简历在不同版式下的 A4 排版效果。",
      /** What each template is, in a line, keyed as the app names its templates (`window/templates.ts`). */
      lines: {
        classic: "单栏结构搭配利落的横线分隔，传统耐看，适配绝大多数求职场景。",
        serif: "衬线字体配合居中抬头，气质沉稳克制，读起来舒展从容。",
        twocolumn: "侧栏归纳技能与语言，主栏聚焦经历与教育，一页能容纳更多信息。",
        swiss: "粗体标题配醒目的强调色横线，结构一目了然，利落而有秩序。",
        minimal: "去掉多余分隔线，以更轻盈的字重与充足留白拉开层次，让视线聚焦内容本身。",
        timeline: "用一条纵向时间轴串联起每段履历，职业发展脉络清晰直观。",
        "compact-career": "单栏高密度、页眉分明，一页装下更多内容，适合应届生与常规岗位。",
        "modern-header": "页眉强调清晰，正文单栏流畅，兼顾辨识度与投递系统解析。",
        "asymmetric-sidebar": "左窄栏放联系与技能，右主栏聚焦经历，内容不多也显得饱满。",
      },
      pick: "选择模板",
      accent: "强调色",
      accentNote: "应用内还支持输入任意 #HEX 色值自定义。",
      sampleLabel: "简历样本",
      sampleZh: "中文简历",
      sampleEn: "English",
    },

    features: {
      title: "从导入到交付，步步顺手。",
      tag: "功能一览",
      lead: "左侧填写内容，右侧实时呈现 A4 排版。点击预览中的任意段落，左侧会自动定位到对应条目，所点即所改。",
      /** Each with one of the app's own icons (`window/icons.ts`). */
      list: [
        {
          icon: "file-up",
          title: "导入已有简历",
          text: "支持文本型 PDF、Word（DOCX）、Markdown、纯文本及 JSON 备份。每次导入都会创建新简历，绝不改动原文件或已有文档。",
        },
        {
          icon: "bold",
          title: "精细的富文本编辑",
          text: "个人简介与经历要点均支持加粗、斜体、下划线及超链接，并内置无序列表与多级缩进，关键成果一目了然。",
        },
        {
          icon: "grip-vertical",
          title: "八大模块自由编排",
          text: "涵盖基本信息、简介、工作、教育、项目、技能、证书与语言八大模块；支持拖拽排序、按需隐藏或自定义模块名称。",
        },
        {
          icon: "layout-grid",
          title: "多版本管理与标签页",
          text: "针对不同岗位维护多份简历，在顶部标签页间快速切换。资料库支持网格与列表视图，查找、排序、复制与重命名一应俱全。",
        },
        {
          icon: "undo-2",
          title: "自动保存与独立撤销",
          text: "每一次修改都会自动保存，也可随时在设置中切回手动模式；每份简历保有独立的撤销与重做记录，放心调整不怕改错。",
        },
        {
          icon: "download",
          title: "四种格式按需导出",
          text: "导出 A4 分页 PDF 与高清 PNG 随时投递；导出 Markdown 方便纯文本版本管理；导出 JSON 备份则连同模板与样式完整保留。",
        },
      ],
    },

    cta: {
      ariaLabel: "下载 Merit",
      /** The ask, in two halves: one line where there is room for it, two on a phone. */
      titleLine1: "无需注册，",
      titleLine2: "打开就能写。",
      note: "不联网、免登录，下载即可在本地开始编写你的第一份简历。",
    },

    footer: {
      privacy: "Merit 坚持本地优先：无账号体系、无后端服务、不收集任何个人数据。",
      github: "GitHub",
    },
  },

  en: {
    name: "Merit",
    iconAlt: "Merit icon",
    tagline: "A focused, local-first resume editor for Mac.",
    download: "Download for Mac",
    languageSwitchLabel: "Switch language",

    pillars: [
      {
        title: "Print-accurate preview",
        text: "Live A4 pagination sits right beside your editor. PDF and PNG exports share the exact same layout engine, so nothing shifts when you export.",
      },
      {
        title: "Style saved with your resume",
        text: "Nine built-in templates. Loose, Standard and Compact set size, line spacing, section spacing and margins together, and font and accent stay tunable. Every style choice travels inside your JSON backup.",
      },
      {
        title: "Local-first, zero accounts",
        text: "No sign-up, no cloud backend, and no network requests. Every resume and export stays strictly on your Mac from start to finish.",
      },
    ],

    templates: {
      title: "One resume, nine distinct layouts.",
      tag: "Templates & Style",
      lead: "Each template comes with a paired typeface and accent color. Pick any thumbnail to see the same content reflow on A4.",
      lines: {
        classic: "Single column with crisp horizontal rules — clean, familiar, and dependable for any application.",
        serif: "Serif typography and a centered header — quiet, poised, and effortless to read.",
        twocolumn: "Skills and languages in a side column, experience in the main column — fits more onto a single page.",
        swiss: "Bold section headings anchored by accent rules — direct, structured, and crisp.",
        minimal: "No divider rules; lighter weights and generous whitespace let the words carry the page.",
        timeline: "A vertical rail linking each milestone with a clear chronological flow.",
        "compact-career": "A dense single column under a clear head — fits more of a first résumé on one page.",
        "modern-header": "A clear head over an even, single flow — distinct, and steady for systems that parse.",
        "asymmetric-sidebar": "Contacts and skills in a narrow column beside your experience — a full page, however little is in it.",
      },
      pick: "Choose a template",
      accent: "Accent",
      accentNote: "Enter any custom #HEX color inside the app.",
      sampleLabel: "Sample resume",
      sampleZh: "Chinese",
      sampleEn: "English",
    },

    features: {
      title: "Smooth from import to final export.",
      tag: "Features",
      lead: "Write on the left while A4 pages paginate live on the right. Click any block in the preview to jump straight to that entry.",
      list: [
        {
          icon: "file-up",
          title: "Import existing resumes",
          text: "Supports text-based PDF, Word (DOCX), Markdown, plain text, and Merit JSON backups. Every import creates a fresh resume without touching the original file.",
        },
        {
          icon: "bold",
          title: "Rich text where it counts",
          text: "Format your summary and bullet points with bold, italic, underline, links, bulleted lists, and multi-level indentation.",
        },
        {
          icon: "grip-vertical",
          title: "Eight sections, your order",
          text: "Covers basics, summary, experience, education, projects, skills, certificates, and languages. Drag to reorder, hide sections, or rename headings.",
        },
        {
          icon: "layout-grid",
          title: "Multi-resume library & tabs",
          text: "Tailor versions for different roles and switch between open tabs. Browse in grid or list view with search, sorting, duplication, and renaming.",
        },
        {
          icon: "undo-2",
          title: "Auto-save & per-resume undo",
          text: "Every edit saves automatically, with an option to switch to manual save. Each resume keeps its own undo and redo history.",
        },
        {
          icon: "download",
          title: "Export in four formats",
          text: "Export paginated A4 PDFs or crisp PNG pages ready to send, plain Markdown for version control, or a JSON backup with all styling intact.",
        },
      ],
    },

    cta: {
      ariaLabel: "Download Merit",
      titleLine1: "No account needed. ",
      titleLine2: "Just open and write.",
      note: "Offline and private — download Merit and start writing locally.",
    },

    footer: {
      privacy: "Merit is strictly local-first: no accounts, no backend, and zero data collection.",
      github: "GitHub",
    },
  },
};

export function getContent(locale: Locale): PageContent {
  return contentByLocale[locale];
}
