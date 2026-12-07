// What the page says. Every sentence a visitor reads is here, apart from the app's own words inside the window.
import type { TemplateId } from "./window/types";

export const content = {
  name: "Merit",
  tagline: "一个用来写简历的 Mac 应用。",
  download: "下载 Mac 版",

  /** Three things worth knowing before anything else, just under the first screen. */
  pillars: [
    { title: "所见即所得", text: "预览、PDF 和 PNG 用的是同一套排版。屏幕上是什么，导出的就是什么。" },
    { title: "样式跟着简历走", text: "六套模板，字体、强调色、字号、行距和页边距随手可调。样式存在简历里，备份带走的是完整的它。" },
    { title: "只在你的 Mac 上", text: "没有账号，没有后端，也不联网。简历从写下的那一刻起，只留在你自己的电脑里。" },
  ],

  templates: {
    title: "换一套版式，内容一字不动。",
    tag: "Templates & style",
    lead: "六套模板各有自己的字体和强调色。挑一套，看同一份简历怎样重新排开。",
    /** What each template is, in a line, keyed as the app names its templates (`window/templates.ts`). */
    lines: {
      classic: "单栏，清爽的分隔线。投递时最稳妥的选择。",
      serif: "衬线字体，居中的抬头，安静而有分寸。",
      twocolumn: "技能和语言排在经历旁边，一页放下更多。",
      swiss: "加粗的标题压在强调色的分隔线上，直接而有条理。",
      minimal: "轻一些的字，大一些的留白，没有分隔线。",
      timeline: "一条时间轴，每一段经历一个圆点。",
    } satisfies Record<TemplateId, string>,
    pick: "选一套模板",
    accent: "强调色",
    accentNote: "App 里还可以填任意一个 #HEX。",
  },

  features: {
    title: "从导入到导出，都在这一个窗口里。",
    tag: "Features",
    lead: "左边编辑，右边就是排好版的 A4。点预览里的任何一段，编辑器会跳到它那里。",
    /** Each with one of the app's own icons (`window/icons.ts`). */
    list: [
      {
        icon: "file-up",
        title: "导入现成的简历",
        text: "PDF、Word、Markdown、纯文本，或者 Merit 的 JSON 备份。导入总是新建一份简历，原文件和已有的简历都不会被改动。",
      },
      {
        icon: "bold",
        title: "要点是富文本",
        text: "个人简介和每一条经历要点都能加粗、斜体、下划线或加上链接；列表、缩进和多步撤销都在。",
      },
      {
        icon: "grip-vertical",
        title: "八个模块随你排",
        text: "拖动排序，隐藏用不上的，或者把标题改成你自己的叫法。",
      },
      {
        icon: "layout-grid",
        title: "多份简历，标签页里切换",
        text: "资料库统一收着：网格或列表，搜索、排序、复制、重命名。",
      },
      {
        icon: "undo-2",
        title: "自动保存，随时撤销",
        text: "每一次改动都会自动保存，想改成手动也可以；每一步都能撤回。",
      },
      {
        icon: "download",
        title: "导出四种格式",
        text: "PDF 和 PNG 就是预览里的那一页；Markdown 只带内容；JSON 备份连模板和样式一起带走。",
      },
    ],
  },

  cta: {
    /** The ask, in two halves: one line where there is room for it, two on a phone. */
    titleLine1: "不用注册，",
    titleLine2: "打开就能写。",
    note: "简历只存在你自己的 Mac 上。",
  },

  footer: {
    privacy: "Merit 没有账号，没有后端，也不联网：简历只存在你自己的 Mac 上。",
    github: "GitHub",
  },
};
