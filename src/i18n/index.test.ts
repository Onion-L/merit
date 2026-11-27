import { expect, test } from "nsh/test";
import { formatDay, installTranslations, relativeTime, showLanguage } from "./index";

const NOW = new Date("2026-11-28T15:00:00").getTime();
const ago = (minutes: number) => NOW - minutes * 60_000;

installTranslations();

test("times read as a person would say them, in English", () => {
  showLanguage("en");
  expect(relativeTime(ago(0), "en", NOW)).toBe("just now");
  expect(relativeTime(ago(5), "en", NOW)).toBe("5 min ago");
  expect(relativeTime(ago(3 * 60), "en", NOW)).toBe("3 h ago");
  expect(relativeTime(ago(26 * 60), "en", NOW)).toBe("yesterday");
  expect(relativeTime(ago(3 * 24 * 60), "en", NOW)).toBe("3 days ago");
  expect(relativeTime(new Date("2026-10-02T08:00:00").getTime(), "en", NOW)).toBe("Oct 2");
  expect(relativeTime(new Date("2025-10-02T08:00:00").getTime(), "en", NOW)).toBe("Oct 2, 2025");
  expect(formatDay(new Date("2025-01-05T08:00:00").getTime(), "en", NOW)).toBe("Jan 5, 2025");
});

test("times read as a person would say them, in Chinese", () => {
  showLanguage("zh");
  expect(relativeTime(ago(0), "zh", NOW)).toBe("刚刚");
  expect(relativeTime(ago(5), "zh", NOW)).toBe("5 分钟前");
  expect(relativeTime(ago(3 * 60), "zh", NOW)).toBe("3 小时前");
  expect(relativeTime(ago(26 * 60), "zh", NOW)).toBe("昨天");
  expect(relativeTime(ago(3 * 24 * 60), "zh", NOW)).toBe("3 天前");
  expect(relativeTime(new Date("2026-10-02T08:00:00").getTime(), "zh", NOW)).toBe("10月2日");
  expect(formatDay(new Date("2025-01-05T08:00:00").getTime(), "zh", NOW)).toBe("2025年1月5日");
});
